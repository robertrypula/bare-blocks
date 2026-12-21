'use strict';

const COMMON_FPS = [30, 60, 75, 90, 120, 144, 165, 180, 240, 360, 480, 500, 540, 750, 1000];

function snapFps(rawFps) {
    const closest = COMMON_FPS.reduce((best, rate) => (
        Math.abs(rawFps - rate) < Math.abs(rawFps - best) ? rate : best
    ));
    const tolerance = Math.max(4, closest * 0.03);

    return Math.abs(rawFps - closest) <= tolerance ? closest : Math.round(rawFps);
}

function detectStartupFps(sampleFrames = 60, fallbackFps = 60) {
    return new Promise((resolve) => {
        const probe = document.createElement('div');
        probe.className = 'fps-probe';
        probe.setAttribute('aria-live', 'polite');
        probe.innerHTML = '<div>Detecting FPS...</div><div class="track"><div class="fill"></div></div>';

        const fill = probe.querySelector('.fill');
        document.body.append(probe);

        const deltas = [];
        const maxSkipped = 10;
        let skipped = 0;
        let prevTime = null;

        function step(now) {
            if (prevTime !== null) {
                const dt = now - prevTime;

                if (dt > 0.4 && dt < 200) {
                    deltas.push(dt);
                } else {
                    skipped++;
                }
            }

            prevTime = now;
            fill.style.transform = `scaleX(${Math.min(1, deltas.length / sampleFrames)})`;

            if (deltas.length < sampleFrames && skipped < maxSkipped) {
                requestAnimationFrame(step);
                return;
            }

            probe.remove();

            if (deltas.length === 0) {
                resolve(fallbackFps);
                return;
            }

            deltas.sort((a, b) => a - b);

            const medianMs = deltas[Math.floor(deltas.length / 2)];
            const rawFps = 1000 / medianMs;
            const snappedFps = snapFps(rawFps);
            const clampedFps = Math.min(1000, Math.max(1, snappedFps));

            resolve(clampedFps);
        }

        requestAnimationFrame(step);
    });
}

function watchFps(onUpdate, intervalMs = 1000) {
    let frames = 0;
    let lastTime = null;

    function tick(now) {
        if (lastTime === null) {
            lastTime = now;
        } else {
            frames++;
            const elapsed = now - lastTime;

            if (elapsed >= intervalMs) {
                onUpdate(Math.round((frames * 1000) / elapsed));
                frames = 0;
                lastTime = now;
            }
        }

        requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
}
