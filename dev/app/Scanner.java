import java.io.*;
import java.util.NoSuchElementException;
import java.util.InputMismatchException;

/**
 * A Scanner for B.U.D.D.H.I. Code. It reads what you type while the program runs.
 * (Added for you, in place of java.util.Scanner, so typing works line by line in the browser.)
 */
public class Scanner implements Closeable {
    private final Reader in;
    private int peeked = -2;          // -2: nothing peeked yet

    public Scanner(InputStream source) { this.in = new InputStreamReader(source); }
    public Scanner(Readable source) { this.in = source instanceof Reader ? (Reader) source : new StringReader(source.toString()); }
    public Scanner(String text) { this.in = new StringReader(text); }
    public Scanner(File file) throws FileNotFoundException { this.in = new BufferedReader(new FileReader(file)); }

    private int peek() {
        if (peeked == -2) {
            try { peeked = in.read(); } catch (IOException e) { peeked = -1; }
        }
        return peeked;
    }
    private int take() { int c = peek(); peeked = -2; return c; }
    private void skipSpace() { while (peek() >= 0 && Character.isWhitespace((char) peek())) take(); }

    public String nextLine() {
        if (peek() < 0) throw new NoSuchElementException("No line found");
        StringBuilder sb = new StringBuilder();
        while (true) {
            int c = take();
            if (c < 0 || c == '\n') break;
            if (c == '\r') { if (peek() == '\n') take(); break; }
            sb.append((char) c);
        }
        return sb.toString();
    }
    public boolean hasNextLine() { return peek() >= 0; }

    private String token() {
        skipSpace();
        if (peek() < 0) throw new NoSuchElementException();
        StringBuilder sb = new StringBuilder();
        while (peek() >= 0 && !Character.isWhitespace((char) peek())) sb.append((char) take());
        return sb.toString();
    }
    private String pending = null;     // a token read by hasNextInt() and friends
    public String next() { if (pending != null) { String t = pending; pending = null; return t; } return token(); }
    public boolean hasNext() {
        if (pending != null) return true;
        skipSpace();
        return peek() >= 0;
    }
    private String look() {
        if (pending == null) { if (!hasNext()) return null; pending = token(); }
        return pending;
    }
    public int nextInt() { String t = next(); try { return Integer.parseInt(t.trim()); } catch (NumberFormatException e) { throw new InputMismatchException("For input string: \"" + t + "\""); } }
    public long nextLong() { String t = next(); try { return Long.parseLong(t.trim()); } catch (NumberFormatException e) { throw new InputMismatchException("For input string: \"" + t + "\""); } }
    public short nextShort() { return (short) nextInt(); }
    public byte nextByte() { return (byte) nextInt(); }
    public double nextDouble() { String t = next(); try { return Double.parseDouble(t.trim()); } catch (NumberFormatException e) { throw new InputMismatchException("For input string: \"" + t + "\""); } }
    public float nextFloat() { return (float) nextDouble(); }
    public boolean nextBoolean() {
        String t = next();
        if (t.equalsIgnoreCase("true")) return true;
        if (t.equalsIgnoreCase("false")) return false;
        throw new InputMismatchException("For input string: \"" + t + "\"");
    }
    public boolean hasNextInt() { String t = look(); if (t == null) return false; try { Integer.parseInt(t); return true; } catch (NumberFormatException e) { return false; } }
    public boolean hasNextLong() { String t = look(); if (t == null) return false; try { Long.parseLong(t); return true; } catch (NumberFormatException e) { return false; } }
    public boolean hasNextDouble() { String t = look(); if (t == null) return false; try { Double.parseDouble(t); return true; } catch (NumberFormatException e) { return false; } }
    public boolean hasNextBoolean() { String t = look(); return t != null && (t.equalsIgnoreCase("true") || t.equalsIgnoreCase("false")); }
    public void close() { try { in.close(); } catch (IOException e) { } }
}
