import { initCustomStations } from './customStations.js';
import { initSettings } from './settings.js';
import { createRadio } from './radio.js';
import { initEqualizer } from './equalizer.js';
import * as db from './db.js';
import * as ui from './ui.js';
import * as player from './player.js';
import { builtInRadioStations } from './stations.js';
import { initAmbientImage, loadSavedBackground, handleBgUpload, openBgModalAndLoadImages } from './backgrounds.js';

let radio;
let playlist = [];
let currentIndex = -1;
let currentRadioIndex = -1;
let isPlaying = false;
let currentMode = 'playlist';
let favoriteStations = JSON.parse(localStorage.getItem('fav_stations') || '[]');
// Station names are also the stored IDs in existing installations.
if (favoriteStations.includes('Lofi Box')) {
    favoriteStations = [...new Set(favoriteStations.map(name => name === 'Lofi Box' ? 'Record Lo-Fi' : name))];
    localStorage.setItem('fav_stations', JSON.stringify(favoriteStations));
}
if (localStorage.getItem('last_station_name') === 'Lofi Box') {
    localStorage.setItem('last_station_name', 'Record Lo-Fi');
}
let showOnlyFavorites = false;

const isElectron = /Electron/.test(navigator.userAgent);

function getFilteredRadioList() {
    return builtInRadioStations
        .filter(s => !s.electronOnly || isElectron)
        .filter(s => !showOnlyFavorites || favoriteStations.includes(s.name));
}

function getRadioViewIndex() {
    if (currentRadioIndex === -1) return -1;
    const visibleList = getFilteredRadioList();
    const currentStation = builtInRadioStations[currentRadioIndex];
    return visibleList.findIndex(s => s.name === currentStation?.name);
}

function setMode(view) {
    // view can be: 'playlist', 'main', 'radio'
    document.body.classList.remove('state-playlist', 'state-main', 'state-radio');
    document.body.classList.add(`state-${view}`);

    // Update button highlights
    ui.modePlaylistBtn.classList.toggle('accent-bg', view === 'playlist');
    ui.modePlaylistBtn.classList.toggle('bg-gray-700', view !== 'playlist');
    ui.modeRadioBtn.classList.toggle('accent-bg', view === 'radio');
    ui.modeRadioBtn.classList.toggle('bg-gray-700', view !== 'radio');

    localStorage.setItem('player_view', view);
    // For internal logic, currentMode tracks what kind of item is playing
    // but the view tracks what is visible.
    ui.updateActiveTrackUI(currentIndex, getRadioViewIndex(), isPlaying, currentMode);
}

function setPlayingState(playing) {
    isPlaying = playing;
    ui.playIcon.classList.toggle('hidden', isPlaying);
    ui.pauseIcon.classList.toggle('hidden', !isPlaying);
    ui.updateActiveTrackUI(currentIndex, getRadioViewIndex(), isPlaying, currentMode);
}

function playTrack(index) {
    if (index < 0 || index >= playlist.length) return;
    player.setupVisualizer();
    radio?.stop();
    radio = null;
    currentMode = 'playlist'; // Set playback mode
    currentIndex = index;
    currentRadioIndex = -1;
    const trackInfo = playlist[currentIndex];

    db.getTrackFileFromDB(trackInfo.id, (file) => {
        if (currentMode !== 'playlist' || playlist[currentIndex] !== trackInfo) return;
        const audioURL = URL.createObjectURL(file);
        if (player.audioPlayer.src.startsWith('blob:')) URL.revokeObjectURL(player.audioPlayer.src);

        player.audioPlayer.src = audioURL;
        ui.currentTrackTitle.textContent = trackInfo.fileName;
        ui.currentTrackArtist.textContent = "Local File";
        ui.progressWrapper.classList.remove('hidden');

        setTimeout(() => ui.applyMarqueeIfNeeded(ui.currentTrackTitle), 100);

        player.audioPlayer.play().catch(e => console.error("Playback error:", e));
        ui.player.classList.remove('translate-y-full');

        if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: trackInfo.fileName,
                artist: trackInfo.artistName,
                album: 'Music Player',
                artwork: [{ src: new URL('logo1.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }]
            });
            navigator.mediaSession.setActionHandler('play', () => player.audioPlayer.play());
            navigator.mediaSession.setActionHandler('pause', () => player.audioPlayer.pause());
            navigator.mediaSession.setActionHandler('previoustrack', playPrev);
            navigator.mediaSession.setActionHandler('nexttrack', playNext);
        }
    });
}

function playRadioStation(index, shouldSyncWheel = true, autoPlay = true, enableSound = true) {
    if (index < 0 || index >= builtInRadioStations.length) return;
    currentMode = 'radio'; // Set playback mode
    player.setupVisualizer();
    currentRadioIndex = index;
    currentIndex = -1;
    const station = builtInRadioStations[index];

    radio?.stop();
    if (player.audioPlayer.src.startsWith('blob:')) {
        player.audioPlayer.pause();
        URL.revokeObjectURL(player.audioPlayer.src);
    }
    radio = createRadio(player.audioPlayer, station, (message, active) => {
        ui.currentTrackArtist.textContent = message;
        setPlayingState(active);
    });
    ui.currentTrackTitle.textContent = station.name;
    ui.currentTrackArtist.textContent = station.genre;
    ui.progressWrapper.classList.add('hidden');
    ui.player.classList.remove('translate-y-full');
    if (shouldSyncWheel) {
        const visibleList = getFilteredRadioList();
        const viewIndex = visibleList.findIndex(s => s.name === station.name);
        if (viewIndex > -1) ui.syncRadioWheel(viewIndex, true, enableSound);
    }

    if (autoPlay) radio.start();
    else setPlayingState(false);

    if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: station.name,
            artist: station.genre,
            album: 'Radio',
            artwork: [{ src: new URL('logo1.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }]
        });
        navigator.mediaSession.setActionHandler('play', () => {
            player.setupVisualizer();
            radio?.start();
        });
        navigator.mediaSession.setActionHandler('pause', () => radio?.stop());
        navigator.mediaSession.setActionHandler('previoustrack', playPrev);
        navigator.mediaSession.setActionHandler('nexttrack', playNext);
        navigator.mediaSession.setActionHandler('seekto', null);
    }

    localStorage.setItem('last_station_name', station.name);
    updateFavoriteUI();
}


function updateFavoriteUI() {
    if (currentMode === 'radio' && currentRadioIndex !== -1) {
        // Find current playing station in global list
        const station = builtInRadioStations[currentRadioIndex];
        if (station) {
            const isFav = favoriteStations.includes(station.name);
            ui.footerFavBtn.classList.toggle('text-red-500', isFav);
            ui.footerFavBtn.classList.toggle('text-white/50', !isFav);
        }
    }
}

function toggleFavorite() {
    if (currentMode !== 'radio' || currentRadioIndex === -1) return;

    // Use global index to get the real station
    const station = builtInRadioStations[currentRadioIndex];
    if (!station) return;

    const idx = favoriteStations.indexOf(station.name);
    let isFavNow;

    if (idx > -1) {
        // Remove from favorites
        favoriteStations.splice(idx, 1);
        isFavNow = false;
    } else {
        // Add to favorites
        favoriteStations.push(station.name);
        isFavNow = true;
    }

    localStorage.setItem('fav_stations', JSON.stringify(favoriteStations));

    // Visual Update Immediate
    ui.footerFavBtn.classList.toggle('text-red-500', isFavNow);
    ui.footerFavBtn.classList.toggle('text-white/50', !isFavNow);

    // Heartbeat animation
    ui.footerFavBtn.classList.remove('heart-pop');
    void ui.footerFavBtn.offsetWidth;
    ui.footerFavBtn.classList.add('heart-pop');
    setTimeout(() => ui.footerFavBtn.classList.remove('heart-pop'), 500);

    // If we are in "Favorites Only" mode and we just removed the currently playing station
    if (showOnlyFavorites && !isFavNow) {
        const remaining = builtInRadioStations.filter(s => favoriteStations.includes(s.name));
        if (remaining.length > 0) {
            // Switch to the first available favorite
            const nextGlobal = builtInRadioStations.findIndex(s => s.name === remaining[0].name);
            playRadioStation(nextGlobal);
        } else {
            // No favorites left? Just refresh UI to show empty state/all
            refreshRadioUI();
        }
        return;
    }

    updateFavoriteUI(); // Sync other UI elements

    // Instant sync for the wheel item (without re-rendering all)
    const radioItems = document.querySelectorAll('.radio-wheel-item');
    radioItems.forEach(item => {
        if (item.textContent.trim().startsWith(station.name)) {
            const existingHeart = item.querySelector('.fa-heart');
            if (isFavNow && !existingHeart) {
                item.insertAdjacentHTML('afterbegin', '<i class="fas fa-heart text-[8px] text-red-500 absolute top-2 right-3"></i>');
            } else if (!isFavNow && existingHeart) {
                existingHeart.remove();
            }
        }
    });

    if (showOnlyFavorites) refreshRadioUI();
}

function removeStation(index) {
    const station = builtInRadioStations[index];
    if (!station?.custom) return;
    if (currentRadioIndex === index) {
        radio?.stop();
        radio = null;
        currentRadioIndex = -1;
        ui.currentTrackTitle.textContent = 'Select a station';
        ui.footerFavBtn.classList.remove('text-red-500');
        ui.footerFavBtn.classList.add('text-white/50');
        ui.currentTrackArtist.textContent = 'Nothing is playing';
        if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
    } else if (currentRadioIndex > index) currentRadioIndex--;
    builtInRadioStations.splice(index, 1);
    favoriteStations = favoriteStations.filter(name => name !== station.name);
    localStorage.setItem('fav_stations', JSON.stringify(favoriteStations));
    if (localStorage.getItem('last_station_name') === station.name) localStorage.removeItem('last_station_name');
    refreshRadioUI();
    updateFavoriteUI();
}

function refreshRadioUI() {
    const stationsToShow = getFilteredRadioList().map(s => ({
        ...s,
        isFavorite: favoriteStations.includes(s.name)
    }));

    ui.displayRadioStations(stationsToShow, (viewIndex) => {
        // Map view index to global index
        const clickedStation = stationsToShow[viewIndex];
        const globalIndex = builtInRadioStations.findIndex(s => s.name === clickedStation.name);
        playRadioStation(globalIndex);
    });

    // Always ensure the active station is centered correctly in the view
    if (currentMode === 'radio' && currentRadioIndex !== -1) {
        const currentStation = builtInRadioStations[currentRadioIndex];
        const viewIndex = stationsToShow.findIndex(s => s.name === currentStation.name);
        if (viewIndex > -1) {
            // Add a small delay to ensure DOM is ready if called rapidly
            setTimeout(() => ui.syncRadioWheel(viewIndex), 10);
        }
    }
}

function togglePlayPause() {
    if (currentMode === 'playlist') {
        if (currentIndex === -1 && playlist.length > 0) return playTrack(0);
        if (currentIndex === -1) return;
    } else {
        if (currentRadioIndex === -1 && builtInRadioStations.length > 0) return playRadioStation(0);
        if (currentRadioIndex === -1) return;
    }
    player.setupVisualizer(); // Ensure AudioContext is active on user gesture
    if (radio) return radio.active ? radio.stop() : radio.start();
    isPlaying ? player.audioPlayer.pause() : player.audioPlayer.play();
}

function playNext() {
    if (currentMode === 'playlist') {
        playTrack((currentIndex + 1) % playlist.length || 0);
    } else {
        const visibleList = getFilteredRadioList();
        if (visibleList.length === 0) return;

        const currentStation = builtInRadioStations[currentRadioIndex];
        const currentViewIndex = visibleList.findIndex(s => s.name === currentStation?.name);

        const nextViewIndex = (currentViewIndex + 1) % visibleList.length;
        const nextStation = visibleList[nextViewIndex];
        const nextGlobalIndex = builtInRadioStations.findIndex(s => s.name === nextStation.name);

        playRadioStation(nextGlobalIndex);
    }
}

function playPrev() {
    if (currentMode === 'playlist') {
        playTrack((currentIndex - 1 + playlist.length) % playlist.length || 0);
    } else {
        const visibleList = getFilteredRadioList();
        if (visibleList.length === 0) return;

        const currentStation = builtInRadioStations[currentRadioIndex];
        const currentViewIndex = visibleList.findIndex(s => s.name === currentStation?.name);

        const prevViewIndex = (currentViewIndex - 1 + visibleList.length) % visibleList.length;
        const nextStation = visibleList[prevViewIndex];
        const nextGlobalIndex = builtInRadioStations.findIndex(s => s.name === nextStation.name);

        playRadioStation(nextGlobalIndex);
    }
}

function deleteTrack(index) {
    if (index < 0 || index >= playlist.length) return;
    const trackIdToDelete = playlist[index].id;

    db.deleteTrackFromDB(trackIdToDelete, () => {
        if (index === currentIndex) {
            player.audioPlayer.pause();
            player.audioPlayer.src = '';
            ui.player.classList.add('translate-y-full');
            currentIndex = -1;
            setPlayingState(false);
        } else if (index < currentIndex) {
            currentIndex--;
        }
        playlist.splice(index, 1);
        ui.displayPlaylist(playlist, playTrack, deleteTrack);
        ui.updateActiveTrackUI(currentIndex, getRadioViewIndex(), isPlaying, currentMode);
    });
}

function handleFiles(event) {
    Array.from(event.target.files).forEach(file => {
        db.saveTrackToDB(file, (newTrack) => {
            playlist.push(newTrack);
            ui.displayPlaylist(playlist, playTrack, deleteTrack);
        });
    });
    ui.audioUpload.value = null;
}

window.addEventListener('DOMContentLoaded', () => {

    if (window.electronAPI && window.electronAPI.onMetadataUpdated) {
        window.electronAPI.onMetadataUpdated((fullTitle) => {
            if (!radio?.playing) return;
            const parts = fullTitle.split(' - ');
            if (parts.length >= 2) {
                ui.currentTrackTitle.textContent = parts[1].trim();
                ui.currentTrackArtist.textContent = parts[0].trim();
            } else {
                ui.currentTrackTitle.textContent = fullTitle;
                ui.currentTrackArtist.textContent = "Radio Stream";
            }
        });
    }

    // Register Service Worker for PWA Store support
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then(() => console.log('Service Worker Registered'))
            .catch(err => console.error('Service Worker Registration Failed', err));
    }

    db.initDB(() => {
        db.loadPlaylistFromDB((loadedPlaylist) => {
            playlist = loadedPlaylist;
            ui.displayPlaylist(playlist, playTrack, deleteTrack);
            ui.updateActiveTrackUI(currentIndex, getRadioViewIndex(), false, currentMode);
        });
        // Background must be loaded AFTER DB is ready
        loadSavedBackground();
        initAmbientImage();
    });

    initCustomStations(builtInRadioStations, () => {
        showOnlyFavorites = false;
        ui.toggleFavoritesBtn.classList.remove('text-red-500');
        refreshRadioUI();
    }, removeStation);

    const savedView = localStorage.getItem('player_view') || 'main';
    setMode(savedView);

    // Make footer visible but collapsed on entry
    ui.player.classList.remove('translate-y-full');
    ui.player.classList.add('collapsed');

    refreshRadioUI();

    // Load last station if exists
    const lastStationName = localStorage.getItem('last_station_name');
    if (lastStationName) {
        const lastIndex = builtInRadioStations.findIndex(s => s.name === lastStationName);
        if (lastIndex > -1) {
            console.log('Auto-playing last station:', lastStationName);
            setTimeout(() => {
                if (!radio && currentIndex === -1 && builtInRadioStations[lastIndex]?.name === lastStationName) playRadioStation(lastIndex, true, false, false);
            }, 100);
        }
    }

    // Load saved volume or default to 50%
    const savedVol = localStorage.getItem('player_volume') || 50;
    ui.volumeSlider.value = savedVol;
    player.audioPlayer.volume = savedVol / 100;

    // Initialize Collapse UI
    ui.initCollapseUI();
    ui.playerCollapseBtn.addEventListener('click', () => {
        ui.player.classList.toggle('collapsed');
    });

    // Pulse Background setting
    const pulseSaved = localStorage.getItem('pulse_enabled') === 'true';
    ui.pulseToggle.checked = pulseSaved;
    player.setPulseEnabled(pulseSaved);

    ui.pulseToggle.addEventListener('change', (e) => {
        localStorage.setItem('pulse_enabled', e.target.checked);
        player.setPulseEnabled(e.target.checked);
    });

    window.addEventListener('resize', () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = ui.appContainer.clientWidth;
        const height = ui.appContainer.clientHeight;

        ui.canvas.width = width * dpr;
        ui.canvas.height = height * dpr;
        ui.canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);

        ui.applyMarqueeToAll();
    });
    window.dispatchEvent(new Event('resize'));

    window.addEventListener('mousemove', (e) => {
        const type = localStorage.getItem('background_type') || 'image';
        if (type === 'image') player.handleParallax(e, ui.imageBg);
    });
    window.addEventListener('deviceorientation', (e) => {
        const type = localStorage.getItem('background_type') || 'image';
        if (type === 'image') player.handleParallax(e, ui.imageBg);
    });

    ui.audioUpload.addEventListener('change', handleFiles);
    initEqualizer();
    ui.toggleEqBtn.addEventListener('click', () => player.cycleVisualizer(ui.toggleEqBtn));
    ui.togglePlaylistBtn.addEventListener('click', () => {
        const currentView = ['playlist', 'main', 'radio'].find(v => document.body.classList.contains(`state-${v}`));
        let nextMode = currentView === 'playlist' ? 'main' : 'playlist';
        setMode(nextMode);
    });

    initSettings({ openBgModalAndLoadImages, togglePlayPause, playNext, playPrev });
    ui.footerFavBtn.addEventListener('click', toggleFavorite);
    ui.toggleFavoritesBtn.addEventListener('click', () => {
        showOnlyFavorites = !showOnlyFavorites;
        ui.toggleFavoritesBtn.classList.toggle('text-red-500', showOnlyFavorites);
        refreshRadioUI();
    });


    ui.closeBgModal.addEventListener('click', () => ui.bgModal.classList.add('hidden'));
    ui.bgUpload.addEventListener('change', handleBgUpload);

    ui.modePlaylistBtn.addEventListener('click', () => {
        const isCurrent = document.body.classList.contains('state-playlist');
        setMode(isCurrent ? 'main' : 'playlist');
    });
    ui.modeRadioBtn.addEventListener('click', () => {
        const isCurrent = document.body.classList.contains('state-radio');
        setMode(isCurrent ? 'main' : 'radio');
    });
    ui.playPauseBtn.addEventListener('click', togglePlayPause);
    ui.nextBtn.addEventListener('click', playNext);
    ui.prevBtn.addEventListener('click', playPrev);

    // Swipe gestures for playlist (Touch & Mouse)
    let startX = null;
    let isDragging = false;
    const swipeThreshold = 50;

    // Touch events
    window.addEventListener('touchstart', (e) => {
        if (e.target.closest('#player, dialog, #ambient, #bgModal')) {
            startX = null;
            return;
        }
        startX = e.changedTouches[0].screenX;
    }, { passive: true });

    window.addEventListener('touchend', (e) => {
        if (startX === null) return;
        const diff = e.changedTouches[0].screenX - startX;
        handleSwipe(diff);
        startX = null;
    }, { passive: true });

    // Mouse events (Drag-to-swipe)
    window.addEventListener('mousedown', (e) => {
        // Don't trigger on interactables or the FOOTER
        if (e.target.closest('button, input, a, label, .track-item, #player, dialog, #ambient, #bgModal')) {
            isDragging = false;
            startX = null;
            return;
        }
        startX = e.screenX;
        isDragging = true;
    });

    window.addEventListener('mouseup', (e) => {
        if (!isDragging || startX === null) return;
        const diff = e.screenX - startX;
        handleSwipe(diff);
        isDragging = false;
        startX = null;
    });

    function handleSwipe(diff) {
        const views = ['playlist', 'main', 'radio'];
        const currentViewIndex = views.findIndex(v => document.body.classList.contains(`state-${v}`));

        if (diff > swipeThreshold) {
            // Swipe Right -> Go Left (towards playlist)
            if (currentViewIndex > 0) setMode(views[currentViewIndex - 1]);
        }
        else if (diff < -swipeThreshold) {
            // Swipe Left -> Go Right (towards radio)
            if (currentViewIndex < views.length - 1) setMode(views[currentViewIndex + 1]);
        }
    }

    player.audioPlayer.addEventListener('timeupdate', () => ui.updateProgress(player.audioPlayer));
    player.audioPlayer.addEventListener('play', () => { if (!radio) setPlayingState(true); });
    player.audioPlayer.addEventListener('pause', () => { if (!radio) setPlayingState(false); });
    player.audioPlayer.addEventListener('ended', () => { if (!radio) playNext(); });

    ui.progressBar.addEventListener('input', () => player.setProgressOnAudio(ui.progressBar));
    ui.volumeSlider.addEventListener('input', () => player.setVolume(ui.volumeSlider));

    // Auto-update UI Listeners
    if (window.electronAPI) {
        const updateModal = document.getElementById('updateModal');
        const updateMessage = document.getElementById('updateMessage');
        const restartBtn = document.getElementById('restartBtn');
        const closeUpdateModal = document.getElementById('closeUpdateModal');

        window.electronAPI.onUpdateAvailable(() => {
            updateMessage.textContent = "New update available. Downloading...";
            updateModal.classList.remove('hidden');
        });

        window.electronAPI.onDownloadProgress((percent) => {
            updateMessage.textContent = `Downloading update: ${Math.round(percent)}%`;
        });

        window.electronAPI.onUpdateDownloaded(() => {
            updateMessage.textContent = "Update downloaded. Ready to install!";
            restartBtn.classList.remove('hidden');
            updateModal.classList.remove('hidden');
        });

        window.electronAPI.onUpdateError((msg) => {
            console.warn('Update error:', msg);
        });

        restartBtn.addEventListener('click', () => {
            window.electronAPI.restartApp();
        });

        closeUpdateModal.addEventListener('click', () => {
            updateModal.classList.add('hidden');
        });
    }

    if (window.Telegram && window.Telegram.WebApp) {
        window.Telegram.WebApp.ready();
        window.Telegram.WebApp.expand();
    }
});
