/**
 * Draw — simple drawing for B.U.D.D.H.I. Code. Pictures appear in the Graphics tab.
 * Coordinates are pixels and (0, 0) is the top-left corner.
 * Colours can be names ("red"), "#ff8800", or Draw.color(r, g, b).
 *
 *     Draw.canvas(400, 300);
 *     Draw.background("lightblue");
 *     Draw.color("orange");
 *     Draw.fillCircle(200, 150, 60);
 */
public class Draw {
    private static void send(String cmd) {
        System.out.print("\u001b]BD;" + cmd + "\u0007");
        System.out.flush();
    }
    private static String n(double v) {
        if (v == Math.rint(v) && Math.abs(v) < 1e15) return Long.toString((long) v);
        return Double.toString(v);
    }
    public static void canvas(int width, int height) { send("canvas\t" + width + "\t" + height); }
    public static void background(String color) { send("background\t" + color); }
    public static void color(String color) { send("color\t" + color); }
    public static void color(int r, int g, int b) { send("color\trgb(" + r + "," + g + "," + b + ")"); }
    public static void thickness(double px) { send("thickness\t" + n(px)); }
    public static void line(double x1, double y1, double x2, double y2) { send("line\t" + n(x1) + "\t" + n(y1) + "\t" + n(x2) + "\t" + n(y2)); }
    public static void circle(double x, double y, double r) { send("circle\t" + n(x) + "\t" + n(y) + "\t" + n(r)); }
    public static void fillCircle(double x, double y, double r) { send("fillCircle\t" + n(x) + "\t" + n(y) + "\t" + n(r)); }
    public static void rect(double x, double y, double w, double h) { send("rect\t" + n(x) + "\t" + n(y) + "\t" + n(w) + "\t" + n(h)); }
    public static void fillRect(double x, double y, double w, double h) { send("fillRect\t" + n(x) + "\t" + n(y) + "\t" + n(w) + "\t" + n(h)); }
    public static void point(double x, double y) { send("point\t" + n(x) + "\t" + n(y)); }
    public static void textSize(double px) { send("textSize\t" + n(px)); }
    public static void text(double x, double y, String s) { send("text\t" + n(x) + "\t" + n(y) + "\t" + s.replace('\t', ' ').replace('\u0007', ' ')); }
    public static void clear() { send("clear"); }
    public static void pause(int ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { }
    }
}
