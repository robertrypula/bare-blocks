'use strict';

class SimulationWrapper {
    containerElement;
    outputElement;
    inputElement;

    outputPixelElements;
    inputKeyElements;

    lastDisplay;
    lastKeypad;
    activeSources;

    containerId;
    inputKeys;
    program;

    maxDeltaMs;
    maxStepMs;
    lastFrameTime;
    timeOffset;

    constructor(config) {
        this.outputPixelElements = [];
        this.inputKeyElements = [];

        this.lastDisplay = [];
        this.lastKeypad = 0;
        this.activeSources = [];

        this.containerId = config.containerId;
        this.inputKeys = config.inputKeys;
        this.program = config.program;

        this.maxDeltaMs = 250;
        this.maxStepMs = Math.floor(1000 / this.program.targetFps);
        this.lastFrameTime = null;
        this.timeOffset = 0;

        this.animationFrame = this.animationFrame.bind(this);
    }

    renderOutput() {
        for (let y = 0; y < this.program.sizeY; y++) {
            const row = this.program.io.getDisplay(y);
            const prev = this.lastDisplay[y];

            if (row === prev) {
                continue;
            }

            const changed = row ^ prev;
            this.lastDisplay[y] = row;

            for (let x = 0; x < this.program.sizeX; x++) {
                const mask = 1 << (this.program.sizeX - 1 - x);
                if (changed & mask) {
                    const pixel = this.outputPixelElements[y * this.program.sizeX + x];
                    pixel.classList.toggle('active', Boolean(row & mask));
                }
            }
        }
    }

    renderInput() {
        const keypad = this.program.io.getKeypad();

        if (keypad === this.lastKeypad) {
            return;
        }
        this.lastKeypad = keypad;

        this.inputKeys.forEach((keyDefinition, index) => {
            const isHigh = Boolean((keypad >>> keyDefinition.bit) & 1);
            this.inputKeyElements[index].classList.toggle('pressed', isHigh);
        });
    }

    createHTMLElementsOutput() {
        this.containerElement.style.setProperty('--cols', this.program.sizeX);
        this.containerElement.style.setProperty('--rows', this.program.sizeY);

        this.outputElement = document.createElement('div');
        this.outputElement.classList.add('output');
        this.outputPixelElements = [];
        this.lastDisplay = new Array(this.program.sizeY).fill(0);

        for (let i = 0; i < this.program.sizeX * this.program.sizeY; i++) {
            const divElement = document.createElement('div');
            this.outputElement.append(divElement);
            this.outputPixelElements.push(divElement);
        }

        this.containerElement.append(this.outputElement);
    }

    createHTMLElementsInput() {
        this.containerElement.style.setProperty('--keys', this.inputKeys.length);

        this.inputElement = document.createElement('div');
        this.inputElement.classList.add('input');
        this.containerElement.append(this.inputElement);
        this.inputKeyElements = [];
        this.lastKeypad = 0;
        this.activeSources = this.inputKeys.map(() => new Set());

        this.inputKeys.forEach((keyDefinition) => {
            const inputKeyElement = document.createElement('button');
            const labelElement = document.createElement('span');

            inputKeyElement.type = 'button';
            labelElement.textContent = keyDefinition.label;

            if (keyDefinition.label.length === 1) {
                inputKeyElement.classList.add('icon');
            }

            if (keyDefinition.rotate) {
                labelElement.style.rotate = `${keyDefinition.rotate}deg`;
            }

            inputKeyElement.append(labelElement);
            this.inputElement.append(inputKeyElement);
            this.inputKeyElements.push(inputKeyElement);
        });
    }

    bitSet(value, position) {
        return (1 << position) | value;
    }

    bitClear(value, position) {
        return ~(1 << position) & value;
    }

    inputHandler(event, code, isUp, source = code) {
        const keyIndex = this.inputKeys.findIndex((key) => key.codes.includes(code));

        if (keyIndex === -1) {
            return;
        }

        if (event.cancelable) {
            event.preventDefault();
        }

        if (!isUp && event.repeat) {
            return;
        }

        const sources = this.activeSources[keyIndex];

        if (isUp) {
            sources.delete(source);
        } else {
            sources.add(source);
        }

        const { bit } = this.inputKeys[keyIndex];
        const keypad = this.program.io.getKeypad();
        this.program.io.setKeypad(
            sources.size > 0
                ? this.bitSet(keypad, bit)
                : this.bitClear(keypad, bit)
        );

        this.renderInput();
    }

    registerEvents() {
        const clearKeypad = () => {
            this.activeSources.forEach((sources) => sources.clear());
            this.program.io.setKeypad(0);
            this.renderInput();
        };

        document.addEventListener('keydown', (event) => {
            if (event.ctrlKey || event.metaKey || event.altKey) {
                return;
            }
            this.inputHandler(event, event.code, false);
        });
        document.addEventListener('keyup', (event) => this.inputHandler(event, event.code, true));
        window.addEventListener('blur', clearKeypad);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                clearKeypad();
            }
        });

        this.inputKeyElements.forEach((element, index) => {
            const code = this.inputKeys[index].codes[0];
            const onUp = (event) => this.inputHandler(event, code, true, `pointer:${event.pointerId}`);

            element.addEventListener('pointerdown', (event) => {
                if (event.button !== 0) {
                    return;
                }
                element.setPointerCapture(event.pointerId);
                this.inputHandler(event, code, false, `pointer:${event.pointerId}`);
            });
            element.addEventListener('pointerup', onUp);
            element.addEventListener('pointercancel', onUp);
            element.addEventListener('contextmenu', (event) => event.preventDefault());
        });
    }

    toTick(simTime) {
        return Math.floor((simTime * this.program.targetFps) / 1000);
    }

    callInit(simTime) {
        this.program.entry.init(this.toTick(simTime));
    }

    callLoop(simTime) {
        this.program.entry.loop(this.toTick(simTime));
    }

    step(frameTime) {
        if (this.lastFrameTime === null) {
            this.lastFrameTime = frameTime;
            const simTime = frameTime - this.timeOffset;
            this.callInit(simTime);
            this.callLoop(simTime);
        } else {
            const prevFrameTime = this.lastFrameTime;
            const delta = frameTime - prevFrameTime;

            if (delta <= 0) {
                return;
            }

            this.lastFrameTime = frameTime;

            if (delta > this.maxDeltaMs || document.visibilityState === 'hidden') {
                this.timeOffset += delta;
                return;
            }

            const targetSimTime = frameTime - this.timeOffset;
            let simTime = prevFrameTime - this.timeOffset;

            while (simTime < targetSimTime) {
                simTime = Math.min(simTime + this.maxStepMs, targetSimTime);
                this.callLoop(simTime);
            }
        }

        this.renderOutput();
    }

    animationFrame(frameTime) {
        this.step(frameTime);
        requestAnimationFrame(this.animationFrame);
    }

    run() {
        this.containerElement = document.getElementById(this.containerId);

        if (!this.containerElement) {
            return;
        }

        this.containerElement.classList.add('simulation-wrapper');
        this.createHTMLElementsOutput();
        this.createHTMLElementsInput();
        this.registerEvents();

        requestAnimationFrame(this.animationFrame);
    }
}
