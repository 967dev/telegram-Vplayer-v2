// One session per selection. A cancelled session cannot restart the shared audio element.
export function createRadio(audio, station, report) {
    const delays = [2000, 4000, 8000];
    let retries = 0;
    let state = 'idle';
    let listeners, timer, stable;

    function clearAttempt() {
        clearTimeout(timer);
        clearTimeout(stable);
        listeners?.abort();
        window.electronAPI?.stopMetadata?.();
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
    }

    function stop(message = station.genre) {
        clearAttempt();
        state = 'idle';
        report(message, false);
    }

    function retry() {
        clearAttempt();
        if (retries >= delays.length) return stop('Unavailable · Tap play to retry');
        state = 'retry';
        const delay = delays[retries++];
        report(`Retry ${retries}/${delays.length} in ${delay / 1000}s`, true);
        timer = setTimeout(connect, delay);
    }

    function connect() {
        state = 'connecting';
        report('Connecting…', true);
        listeners = new AbortController();
        const { signal } = listeners;
        const on = (name, fn) => audio.addEventListener(name, fn, { signal });
        timer = setTimeout(retry, 15000);
        on('error', retry);
        on('ended', retry);
        on('waiting', () => {
            if (state !== 'playing') return;
            state = 'buffering';
            clearTimeout(stable);
            report('Buffering…', true);
            timer = setTimeout(retry, 15000);
        });
        on('playing', () => {
            clearTimeout(timer);
            clearTimeout(stable);
            state = 'playing';
            report(station.genre, true);
            // Short bursts of audio should not create an endless reconnect loop.
            stable = setTimeout(() => { retries = 0; }, 30000);
            if (!station.noMetadata) window.electronAPI?.startMetadata?.(station.streamUrl);
        });
        on('pause', () => {
            if (audio.paused && !audio.error && !audio.ended) stop();
        });
        audio.src = station.streamUrl;
        audio.play().catch(error => {
            if (signal.aborted) return;
            if (error.name === 'NotAllowedError') stop('Tap play to start');
            else if (error.name === 'AbortError') stop();
            else retry();
        });
    }

    return {
        get active() { return state !== 'idle'; },
        get playing() { return state === 'playing'; },
        start() {
            if (state !== 'idle') return;
            retries = 0;
            connect();
        },
        stop
    };
}
