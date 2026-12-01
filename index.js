"use strict";

// Analogue clock: drives three hands and a digital readout from the system clock.
// Sweeps on requestAnimationFrame by default; steps once per second under
// reduced motion. Cadence is re-evaluated on preference and visibility changes.

// A full revolution divided by the units each hand counts.
const DEGREES_PER_HOUR = 30;    // 360 / 12
const DEGREES_PER_MINUTE = 6;   // 360 / 60
const DEGREES_PER_SECOND = 6;   // 360 / 60

const MS_PER_SECOND = 1000;

// Day is the half-open interval [DAY_START_HOUR, NIGHT_START_HOUR) in local
// whole hours; the rest is night. Palettes themselves live in index.css.
const DAY_START_HOUR = 6;
const NIGHT_START_HOUR = 18;

// Keeps browser chrome in step with the dial. Must match --day-bg-a /
// --night-bg-a in index.css.
const THEME_COLOUR = {
    day: "#fff4e6",
    night: "#15101f",
};

const elements = {
    hour: document.getElementById("hour"),
    minute: document.getElementById("minute"),
    second: document.getElementById("second"),
    readout: document.getElementById("readout"),
};

// Optional: the dial themes correctly without it, so a missing tag is not an
// error the way a missing hand would be.
const themeColourMeta = document.querySelector('meta[name="theme-color"]');

const missing = Object.keys(elements).filter((key) => elements[key] === null);
if (missing.length > 0) {
    throw new Error(`Clock markup is missing required element(s): #${missing.join(", #")}`);
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let frameHandle = 0;
let timeoutHandle = 0;
let lastReadout = "";
let lastPeriod = "";

// "day" or "night" for a local 24-hour hour value.
function periodFor(hour24) {
    const isDay = hour24 >= DAY_START_HOUR && hour24 < NIGHT_START_HOUR;
    return isDay ? "day" : "night";
}

// Swapping the palette is one attribute write on <html>; index.css maps
// data-period onto the custom properties everything else reads.
function applyPeriod(period) {
    if (period === lastPeriod) {
        return;
    }
    lastPeriod = period;
    document.documentElement.dataset.period = period;
    if (themeColourMeta !== null) {
        themeColourMeta.setAttribute("content", THEME_COLOUR[period]);
    }
}

// The stylesheet centres each hand with translateX(-50%) and assigning
// `transform` replaces that, so the translate is reapplied here.
function aim(hand, degrees) {
    hand.style.transform = `translateX(-50%) rotate(${degrees}deg)`;
}

function paint() {
    const now = new Date();
    const sweeping = !reducedMotion.matches;

    // Checked every repaint so the dial turns over by itself at 06:00 and
    // 18:00. applyPeriod() exits early unless the period actually changed.
    applyPeriod(periodFor(now.getHours()));

    // Carrying the fraction of each unit into the next is what makes the motion
    // continuous: at half past three the hour hand already sits halfway
    // between 3 and 4 rather than jumping there on the hour.
    const seconds = now.getSeconds() + (sweeping ? now.getMilliseconds() / MS_PER_SECOND : 0);
    const minutes = now.getMinutes() + seconds / 60;
    const hours = (now.getHours() % 12) + minutes / 60;

    aim(elements.hour, hours * DEGREES_PER_HOUR);
    aim(elements.minute, minutes * DEGREES_PER_MINUTE);
    aim(elements.second, seconds * DEGREES_PER_SECOND);

    // The readout changes once a second but a sweeping clock paints ~60 times a
    // second, so comparing first skips the write on the ~59 identical frames.
    const text = now.toLocaleTimeString();
    if (text !== lastReadout) {
        lastReadout = text;
        elements.readout.textContent = text;
        elements.readout.dateTime = now.toISOString();
    }
}

function stop() {
    cancelAnimationFrame(frameHandle);
    clearTimeout(timeoutHandle);
}

function sweep() {
    paint();
    frameHandle = requestAnimationFrame(sweep);
}

function step() {
    paint();
    // Re-aim at the next whole second rather than waiting a flat 1000 ms, which
    // would accumulate this handler's own run time as drift.
    timeoutHandle = setTimeout(step, MS_PER_SECOND - (Date.now() % MS_PER_SECOND));
}

// Idempotent: cancels whatever is pending before starting the cadence that
// currently applies, so it is safe to call on any event.
function start() {
    stop();
    if (reducedMotion.matches) {
        step();
    } else {
        sweep();
    }
}

reducedMotion.addEventListener("change", start);

document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        stop();
    } else {
        start();
    }
});

start();
