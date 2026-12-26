import LCD from "@SignalRGB/lcd";

export function Name() { return "Ajazz AKP02"; }
export function VendorId() { return 0x0300; }
export function ProductId() { return 0x3017; }
export function Type() { return "hid"; }
export function DeviceType() { return "lcd"; }   // lists it as an LCD
export function Publisher() { return "Custom"; }
export function Size() { return [1, 1]; }
export function LedNames() { return []; }
export function LedPositions() { return []; }

/* global
 * panelBrightness:readonly
 * screenOn:readonly
 */
export function ControllableParameters() {
    return [
        {"property": "screenOn", "label": "Panel Power", "type": "boolean", "default": "true"},
        {"property": "panelBrightness", "label": "Panel Backlight", "type": "number", "min": "0", "max": "100", "step": "1", "default": "80"},
    ];
}

const REPORT_SIZE = 1024;

// The panel takes portrait JPEGs. Set rotation to 90/270 in SignalRGB for landscape.
const WIDTH = 462;
const HEIGHT = 1920;

const FRAME_INTERVAL_MS = 100;   // about 10 fps
const KEEPALIVE_MS = 5000;

// Byte 12 of the draw header. Your first script used 0xB1. The Linux library
// describes width/height/x/y as all zero for a full frame, so start with 0.
const HEADER_BYTE_12 = 0x00;

let lastFrame = 0;
let lastKeepalive = 0;
let logged = false;

// Sends one HID report: a 0x00 report ID, then 1024 bytes, zero padded.
function sendReport(bytes) {
    const packet = [0x00].concat(bytes);
    while (packet.length < REPORT_SIZE + 1) {
        packet.push(0x00);
    }
    device.write(packet, REPORT_SIZE + 1);
}

function crtCommand(mnemonic, params = []) {
    const m = mnemonic.split("").map((c) => c.charCodeAt(0));
    sendReport([0x43, 0x52, 0x54, 0x00, 0x00, ...m, 0x00, 0x00, ...params]);
}

function drawHeader(jpegLength) {
    const total = jpegLength + 32;
    const h = new Array(32).fill(0);
    h[0] = 0x43; h[1] = 0x52; h[2] = 0x54;   // "CRT"
    h[5] = 0x44; h[6] = 0x52; h[7] = 0x41;   // "DRA"
    h[8]  = (total >>> 24) & 0xff;
    h[9]  = (total >>> 16) & 0xff;
    h[10] = (total >>> 8) & 0xff;
    h[11] = total & 0xff;
    h[12] = HEADER_BYTE_12;
    return h;
}

// Reports the size and type of the first frame in the device console.
function describeJpeg(jpeg) {
    for (let i = 2; i + 8 < jpeg.length; ) {
        if ((jpeg[i] & 0xff) !== 0xff) { break; }
        const marker = jpeg[i + 1] & 0xff;
        if (marker === 0xc0 || marker === 0xc2) {
            const h = ((jpeg[i + 5] & 0xff) << 8) | (jpeg[i + 6] & 0xff);
            const w = ((jpeg[i + 7] & 0xff) << 8) | (jpeg[i + 8] & 0xff);
            return `${w}x${h}, ${marker === 0xc0 ? "baseline" : "progressive"}`;
        }
        i += 2 + (((jpeg[i + 2] & 0xff) << 8) | (jpeg[i + 3] & 0xff));
    }
    return "not recognised as JPEG";
}

function sendFrame(jpeg) {
    const data = drawHeader(jpeg.length).concat(jpeg);
    for (let offset = 0; offset < data.length; offset += REPORT_SIZE) {
        sendReport(data.slice(offset, offset + REPORT_SIZE));
    }
    crtCommand("STP");   // show the frame
}

export function Validate(endpoint) {
    return endpoint.interface === 0;
}

// Turns the panel on or off and sets the backlight from the device settings.
function applyPower() {
    if (screenOn) {
        crtCommand("DIS");
        crtCommand("LIG", [Number(panelBrightness)]);
    } else {
        crtCommand("HAN");
    }
}

export function onscreenOnChanged() {
    applyPower();
}

export function onpanelBrightnessChanged() {
    if (screenOn) {
        crtCommand("LIG", [Number(panelBrightness)]);
    }
}

export function Initialize() {
    LCD.initialize({ width: WIDTH, height: HEIGHT });
    applyPower();
    crtCommand("CONNECT");
    lastKeepalive = Date.now();
    lastFrame = 0;
    logged = false;
}

export function Render() {
    const now = Date.now();

    if (now - lastKeepalive >= KEEPALIVE_MS) {
        crtCommand("CONNECT");
        lastKeepalive = now;
    }

    if (!screenOn) { return; }
    if (now - lastFrame < FRAME_INTERVAL_MS) { return; }
    lastFrame = now;

    const frame = LCD.getFrame({ format: "JPEG" });
    if (!frame || !frame.length) { return; }
    const jpeg = Array.from(frame);

    if (!logged) {
        device.log(`First frame: ${jpeg.length} bytes, ${describeJpeg(jpeg)}`);
        logged = true;
    }

    sendFrame(jpeg);
}

export function Shutdown() {
    crtCommand("HAN");
}
