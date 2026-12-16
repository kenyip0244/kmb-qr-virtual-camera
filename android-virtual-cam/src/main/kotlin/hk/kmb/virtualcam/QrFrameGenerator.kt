package hk.kmb.virtualcam

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.min

/**
 * Generates high-contrast Level-H QR Code bitmaps with a guaranteed 15% Quiet Zone
 * for Android VirtualDisplay / virtual camera test pipelines.
 */
object QrFrameGenerator {
    private const val KMB_BASE_URL = "https://www.kmb.hk/?action=vc&vid="
    private const val QUIET_ZONE_RATIO = 0.15f

    fun formatPlate(raw: String): String =
        raw.replace(Regex("\\s+"), "").uppercase()

    fun buildKmbUrl(rawPlate: String): String {
        val clean = formatPlate(rawPlate)
        return if (clean.isEmpty()) "" else "$KMB_BASE_URL$clean"
    }

    /**
     * Renders a pure white (#FFFFFF) / pure black (#000000) QR code frame
     * centered inside [width] x [height] (e.g., 1280x720 16:9 or 1440x1080 4:3).
     */
    fun generateFrame(
        rawPlate: String,
        width: Int = 1280,
        height: Int = 720,
        darkSurround: Boolean = false
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(if (darkSurround) Color.rgb(11, 15, 25) else Color.WHITE)

        val url = buildKmbUrl(rawPlate)
        if (url.isEmpty()) return bitmap

        val hints = mapOf(
            EncodeHintType.ERROR_CORRECTION to ErrorCorrectionLevel.H,
            EncodeHintType.MARGIN to 0,
            EncodeHintType.CHARACTER_SET to "UTF-8"
        )
        val matrix = QRCodeWriter().encode(url, BarcodeFormat.QR_CODE, 0, 0, hints)
        val moduleCount = matrix.width

        val squareSize = min(width, height)
        val squareX = (width - squareSize) / 2
        val squareY = (height - squareSize) / 2

        val whitePaint = Paint().apply {
            color = Color.WHITE
            style = Paint.Style.FILL
            isAntiAlias = false
        }
        canvas.drawRect(
            squareX.toFloat(),
            squareY.toFloat(),
            (squareX + squareSize).toFloat(),
            (squareY + squareSize).toFloat(),
            whitePaint
        )

        val quietZonePx = ceil(squareSize * QUIET_ZONE_RATIO).toInt()
        val maxMatrixPx = squareSize - quietZonePx * 2
        val modulePx = maxOf(1, floor(maxMatrixPx.toDouble() / moduleCount).toInt())
        val actualMatrixPx = modulePx * moduleCount

        val offsetX = squareX + (squareSize - actualMatrixPx) / 2
        val offsetY = squareY + (squareSize - actualMatrixPx) / 2

        val blackPaint = Paint().apply {
            color = Color.BLACK
            style = Paint.Style.FILL
            isAntiAlias = false
        }

        for (y in 0 until moduleCount) {
            for (x in 0 until moduleCount) {
                if (matrix.get(x, y)) {
                    val left = (offsetX + x * modulePx).toFloat()
                    val top = (offsetY + y * modulePx).toFloat()
                    canvas.drawRect(left, top, left + modulePx, top + modulePx, blackPaint)
                }
            }
        }
        return bitmap
    }
}
