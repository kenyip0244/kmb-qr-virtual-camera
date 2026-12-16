package hk.kmb.virtualcam

import android.graphics.Bitmap
import java.io.BufferedReader
import java.io.ByteArrayOutputStream
import java.io.InputStreamReader
import java.io.OutputStream
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * Localhost MJPEG + Control HTTP server for piping Android QR VirtualDisplay frames
 * over `adb forward tcp:19800 tcp:19800` into v4l2loopback, Android Emulator, or OBS Virtual Camera.
 *
 * Endpoints:
 *   GET /stream.mjpg         -> Multipart MJPEG video stream
 *   GET /plate?vid=AB1234    -> Dynamically switches active plate for headless QR rendering
 */
class VirtualCameraStreamBridge(
    private val port: Int = 19800,
    private val targetFps: Int = 15
) {
    private val running = AtomicBoolean(false)
    private val latestJpeg = AtomicReference<ByteArray?>(null)
    private val activePlate = AtomicReference("AB1234")
    private val executor = Executors.newCachedThreadPool()
    private var serverSocket: ServerSocket? = null

    fun start() {
        if (!running.compareAndSet(false, true)) return
        updatePlate(activePlate.get())
        executor.execute {
            try {
                val socket = ServerSocket(port)
                serverSocket = socket
                while (running.get()) {
                    val client = socket.accept()
                    executor.execute { handleClient(client) }
                }
            } catch (_: Exception) {
                // Socket closed on stop()
            }
        }
    }

    fun stop() {
        if (!running.compareAndSet(true, false)) return
        try {
            serverSocket?.close()
        } catch (_: Exception) {
        }
        executor.shutdownNow()
    }

    /** Push a captured VirtualDisplay / QR Bitmap as the current MJPEG frame. */
    fun pushBitmap(bitmap: Bitmap, jpegQuality: Int = 92) {
        val baos = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.JPEG, jpegQuality, baos)
        latestJpeg.set(baos.toByteArray())
    }

    /** Dynamically update the QR plate in headless generator mode. */
    fun updatePlate(rawPlate: String) {
        val formatted = QrFrameGenerator.formatPlate(rawPlate)
        if (formatted.isEmpty()) return
        activePlate.set(formatted)
        val bmp = QrFrameGenerator.generateFrame(formatted, width = 1280, height = 720)
        pushBitmap(bmp)
        bmp.recycle()
    }

    private fun handleClient(client: Socket) {
        client.use { socket ->
            val reader = BufferedReader(InputStreamReader(socket.getInputStream()))
            val requestLine = reader.readLine() ?: return
            val path = requestLine.split(" ").getOrNull(1) ?: "/"
            val out = socket.getOutputStream()

            when {
                path.startsWith("/plate?vid=") -> {
                    val vid = path.substringAfter("/plate?vid=").substringBefore("&")
                    updatePlate(vid)
                    val body = "{\"ok\":true,\"plate\":\"${activePlate.get()}\",\"url\":\"${QrFrameGenerator.buildKmbUrl(activePlate.get())}\"}"
                    val resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n$body"
                    out.write(resp.toByteArray())
                    out.flush()
                }

                path.startsWith("/stream.mjpg") -> streamMjpeg(out)

                else -> {
                    val body = "KMB QR Virtual Camera Bridge running on port $port. Stream: /stream.mjpg"
                    val resp = "HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: ${body.length}\r\n\r\n$body"
                    out.write(resp.toByteArray())
                    out.flush()
                }
            }
        }
    }

    private fun streamMjpeg(out: OutputStream) {
        val boundary = "kmbqrframe"
        val header = buildString {
            append("HTTP/1.1 200 OK\r\n")
            append("Cache-Control: no-cache\r\n")
            append("Connection: close\r\n")
            append("Content-Type: multipart/x-mixed-replace; boundary=$boundary\r\n\r\n")
        }
        out.write(header.toByteArray())
        out.flush()

        val intervalMs = (1000L / targetFps.coerceIn(1, 30))
        while (running.get()) {
            val frame = latestJpeg.get()
            if (frame != null) {
                try {
                    val partHeader = "--$boundary\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.size}\r\n\r\n"
                    out.write(partHeader.toByteArray())
                    out.write(frame)
                    out.write("\r\n".toByteArray())
                    out.flush()
                } catch (_: Exception) {
                    break
                }
            }
            try {
                Thread.sleep(intervalMs)
            } catch (_: InterruptedException) {
                break
            }
        }
    }
}
