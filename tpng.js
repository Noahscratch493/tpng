/*
 * TPNG.js
 * Text-PNG JavaScript Library
 * Format: TPNG 1.0
 */

class TPNG {
    constructor(width = 1, height = 1, fill = "#00000000") {
        this.width = width;
        this.height = height;
        this.pixels = new Uint8ClampedArray(width * height * 4);

        this.fill(fill);
    }

    // Validate image dimensions
    static validateSize(width, height) {
        if (
            !Number.isInteger(width) ||
            !Number.isInteger(height) ||
            width < 1 ||
            height < 1 ||
            width * height > 1000000
        ) {
            throw new Error("Invalid TPNG dimensions.");
        }
    }

    // Convert HEX to RGBA
    static hexToRGBA(hex) {
        hex = hex.replace("#", "");

        if (![3, 4, 6, 8].includes(hex.length)) {
            throw new Error("Invalid HEX color.");
        }

        if (hex.length <= 4) {
            hex = [...hex].map(c => c + c).join("");
        }

        if (hex.length === 6) hex += "FF";

        return [
            parseInt(hex.slice(0, 2), 16),
            parseInt(hex.slice(2, 4), 16),
            parseInt(hex.slice(4, 6), 16),
            parseInt(hex.slice(6, 8), 16)
        ];
    }

    // Convert RGBA to HEX
    static rgbaToHex(rgba, includeAlpha = true) {
        const hex = rgba
            .map(v => Math.round(v).toString(16).padStart(2, "0"))
            .join("")
            .toUpperCase();

        return "#" + (includeAlpha ? hex : hex.slice(0, 6));
    }

    // Get pixel array index
    index(x, y) {
        if (
            !Number.isInteger(x) ||
            !Number.isInteger(y) ||
            x < 0 || y < 0 ||
            x >= this.width ||
            y >= this.height
        ) {
            throw new RangeError("Pixel coordinates out of bounds.");
        }

        return (y * this.width + x) * 4;
    }

    // Fill entire image
    fill(color) {
        const rgba = typeof color === "string"
            ? TPNG.hexToRGBA(color)
            : color;

        for (let i = 0; i < this.width * this.height; i++) {
            this.pixels.set(rgba, i * 4);
        }

        return this;
    }

    // Read pixel
    getPixel(x, y) {
        const i = this.index(x, y);

        return {
            r: this.pixels[i],
            g: this.pixels[i + 1],
            b: this.pixels[i + 2],
            a: this.pixels[i + 3]
        };
    }

    // Set pixel
    setPixel(x, y, color) {
        const i = this.index(x, y);

        const rgba = typeof color === "string"
            ? TPNG.hexToRGBA(color)
            : color;

        if (!rgba || rgba.length !== 4 ||
            rgba.some(v => !Number.isInteger(v) || v < 0 || v > 255)) {
            throw new Error("Invalid RGBA color.");
        }

        this.pixels.set(rgba, i);

        return this;
    }

    // Add pixel (alias for setPixel)
    addPixel(x, y, color) {
        return this.setPixel(x, y, color);
    }

    // Read raw image data
    getData() {
        return new Uint8ClampedArray(this.pixels);
    }

    // Replace raw image data
    setData(data) {
        if (data.length !== this.width * this.height * 4) {
            throw new Error("Incorrect pixel data length.");
        }

        this.pixels = new Uint8ClampedArray(data);

        return this;
    }

    // Resize image
    resize(newWidth, newHeight, fill = "#00000000") {
        TPNG.validateSize(newWidth, newHeight);

        const oldWidth = this.width;
        const oldHeight = this.height;
        const oldPixels = this.pixels;

        this.width = newWidth;
        this.height = newHeight;
        this.pixels = new Uint8ClampedArray(newWidth * newHeight * 4);

        const rgba = TPNG.hexToRGBA(fill);

        for (let i = 0; i < newWidth * newHeight; i++) {
            this.pixels.set(rgba, i * 4);
        }

        for (let y = 0; y < Math.min(oldHeight, newHeight); y++) {
            for (let x = 0; x < Math.min(oldWidth, newWidth); x++) {
                const oldI = (y * oldWidth + x) * 4;
                const newI = (y * newWidth + x) * 4;

                this.pixels.set(oldPixels.slice(oldI, oldI + 4), newI);
            }
        }

        return this;
    }

    // Parse TPNG text
    static parse(text) {
        const lines = text.trim().split(/\r?\n/);

        if (lines[0]?.trim() !== "TPNG 1.0") {
            throw new Error("Unsupported TPNG version.");
        }

        const size = lines[1]?.trim().match(/^SIZE\s+(\d+)\s+(\d+)$/i);

        if (!size) {
            throw new Error("Invalid SIZE header.");
        }

        const width = Number(size[1]);
        const height = Number(size[2]);

        TPNG.validateSize(width, height);

        if (lines[2]?.trim().toUpperCase() !== "DATA") {
            throw new Error("Missing DATA header.");
        }

        const rows = lines.slice(3);

        if (rows.length !== height) {
            throw new Error("Incorrect number of pixel rows.");
        }

        const image = new TPNG(width, height);

        for (let y = 0; y < height; y++) {
            const colors = rows[y].trim().split(/\s+/);

            if (colors.length !== width) {
                throw new Error(`Incorrect pixel count on row ${y + 1}.`);
            }

            for (let x = 0; x < width; x++) {
                image.setPixel(x, y, colors[x]);
            }
        }

        return image;
    }

    // Export TPNG text
    toString(options = {}) {
        const includeAlpha = options.alpha !== false;

        let output = `TPNG 1.0\nSIZE ${this.width} ${this.height}\nDATA\n`;

        for (let y = 0; y < this.height; y++) {
            const row = [];

            for (let x = 0; x < this.width; x++) {
                const pixel = this.getPixel(x, y);

                row.push(TPNG.rgbaToHex(
                    [pixel.r, pixel.g, pixel.b, pixel.a],
                    includeAlpha
                ));
            }

            output += row.join(" ") + "\n";
        }

        return output.trimEnd();
    }

    // Render onto Canvas
    render(canvas, scale = 1) {
        canvas.width = this.width;
        canvas.height = this.height;

        const ctx = canvas.getContext("2d");

        ctx.imageSmoothingEnabled = false;

        const imageData = new ImageData(
            new Uint8ClampedArray(this.pixels),
            this.width,
            this.height
        );

        ctx.putImageData(imageData, 0, 0);

        if (scale !== 1) {
            canvas.style.width = `${this.width * scale}px`;
            canvas.style.height = `${this.height * scale}px`;
            canvas.style.imageRendering = "pixelated";
        }

        return canvas;
    }

    // Convert to PNG Blob
    async toPNG() {
        const canvas = document.createElement("canvas");

        this.render(canvas);

        return new Promise(resolve => {
            canvas.toBlob(resolve, "image/png");
        });
    }

    // Download TPNG
    download(filename = "image.tpng") {
        TPNG.download(
            new Blob([this.toString()], {
                type: "text/plain;charset=utf-8"
            }),
            filename
        );
    }

    // Download PNG
    async downloadPNG(filename = "image.png") {
        const blob = await this.toPNG();
        TPNG.download(blob, filename);
    }

    // Shared download helper
    static download(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");

        a.href = url;
        a.download = filename;
        a.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // Import PNG image
    static async fromPNG(file) {
        const bitmap = await createImageBitmap(file);

        TPNG.validateSize(bitmap.width, bitmap.height);

        const canvas = document.createElement("canvas");

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;

        const ctx = canvas.getContext("2d", {
            willReadFrequently: true
        });

        ctx.drawImage(bitmap, 0, 0);

        const data = ctx.getImageData(
            0, 0, bitmap.width, bitmap.height
        );

        const image = new TPNG(bitmap.width, bitmap.height);

        image.setData(data.data);

        bitmap.close();

        return image;
    }

    // Clone image
    clone() {
        const image = new TPNG(this.width, this.height);
        image.setData(this.pixels);

        return image;
    }
}

// Make available globally and through modules
if (typeof window !== "undefined") {
    window.TPNG = TPNG;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = TPNG;
}
