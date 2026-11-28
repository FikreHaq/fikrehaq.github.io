(function () {
    'use strict';

    const STYLE_ID = 'fh-media-player-runtime-style';
    const CLOSE_DURATION = 380;

    const AUDIO_EXTENSIONS = /\.(mp3|m4a|aac|wav|ogg|opus|flac|wma)$/i;
    const VIDEO_EXTENSIONS = /\.(mp4|3gp|webm|mkv|avi|ogv|m4v|mov|mpeg|mpg)$/i;
    const PDF_EXTENSIONS = /\.pdf$/i;
    const IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|gif|webp|avif|bmp)$/i;

    /* ===== Runtime Styles ===== */
    function injectRuntimeStyles() {
        let style = document.getElementById(STYLE_ID);

        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
            document.head.appendChild(style);
        }

        style.textContent = `
            @keyframes fh-pulse-animation {
                0% { box-shadow: 0 0 4px var(--shadow-pink); }
                100% { box-shadow: 0 0 10px var(--shadow-brown); }
            }

            @keyframes fh-bar-breathe {
                0%, 100% {
                    transform: scaleY(1);
                    opacity: .4;
                }
                50% {
                    transform: scaleY(1.4);
                    opacity: .8;
                }
            }

            @keyframes fh-bar-dance {
                0% { transform: scaleY(.4); }
                100% { transform: scaleY(1.2); }
            }

            @keyframes fh-bar-loading {
                0% {
                    transform: translateY(-3px);
                    background-color: var(--pink-2);
                }
                100% {
                    transform: translateY(3px);
                    background-color: var(--brown-1);
                }
            }

            @keyframes fh-capsule-pulse {
                0% { box-shadow: 0 0 2px var(--shadow-pink); }
                100% { box-shadow: 0 0 8px var(--shadow-brown); }
            }

            /* آڈیو ڈاؤن لوڈ بٹن */
            .fh-audio-actions {
                justify-content: center !important;
                align-items: center !important;
            }

            .fh-audio-actions .fh-audio-download-btn {
                flex: 0 1 225px !important;
                width: 225px !important;
                max-width: 100% !important;
                min-width: 0 !important;
                background: var(--gradient-main) !important;
                color: var(--cream) !important;
                border: 1px solid var(--brown-2) !important;
                box-shadow: var(--elevated-shadow) !important;
            }

            .fh-audio-actions .fh-audio-download-btn i {
                color: var(--cream) !important;
            }

            .fh-audio-actions .fh-audio-download-btn:hover {
                background: var(--gradient-premium) !important;
                box-shadow: var(--elevated-hover) !important;
            }

            /* میڈیا پری ویو */
            .fh-iframe-inner.fh-type-image {
                height: 360px !important;
            }

            .fh-iframe-container-video iframe {
                display: block !important;
                width: 100% !important;
                height: 100% !important;
                border: 0 !important;
            }

            .fh-skip-btn:focus-visible,
            .fh-action-btn:focus-visible {
                outline: 2px solid var(--brown-2) !important;
                outline-offset: 3px !important;
            }
        `;
    }

    injectRuntimeStyles();

    /* ===== Duplicate Listener Protection ===== */
    if (window.__fhMediaPlayerClickHandler) {
        document.removeEventListener(
            'click',
            window.__fhMediaPlayerClickHandler,
            false
        );
    }

    window.currentActivePlayer = window.currentActivePlayer || null;

    /* ===== Element Helpers ===== */
    function createElement(tagName, className, text) {
        const element = document.createElement(tagName);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = text;
        }

        return element;
    }

    function setButtonContent(button, iconClass, label) {
        button.replaceChildren();

        if (iconClass) {
            const icon = createElement('i', iconClass);
            icon.setAttribute('aria-hidden', 'true');
            button.appendChild(icon);
        }

        const text = createElement('span', '', label);
        button.appendChild(text);

        button.setAttribute('aria-label', label);
    }

    function createActionButton(
        tagName,
        className,
        iconClass,
        label,
        href
    ) {
        const button = createElement(tagName, className);

        if (tagName === 'a') {
            button.href = href;
            button.target = '_blank';
            button.rel = 'noopener noreferrer';
        } else {
            button.type = 'button';
        }

        setButtonContent(button, iconClass, label);

        return button;
    }

    /* ===== Player Structure ===== */
    function createPlayerShell() {
        const wrapper = createElement(
            'div',
            'fh-card-player-dropdown'
        );

        const inner = createElement(
            'div',
            'fh-dropdown-inner'
        );

        wrapper.appendChild(inner);
        wrapper.__fhCleanups = [];

        return { wrapper, inner };
    }

    function openPlayer(card, wrapper) {
        card.appendChild(wrapper);

        window.currentActivePlayer = wrapper;

        requestAnimationFrame(function () {
            if (wrapper.isConnected) {
                wrapper.classList.add('fh-open');
            }
        });
    }

    /* ===== Player Cleanup ===== */
    function stopPlayerMedia(wrapper) {
        if (Array.isArray(wrapper.__fhCleanups)) {
            wrapper.__fhCleanups.forEach(function (cleanup) {
                try {
                    cleanup();
                } catch (_) {}
            });

            wrapper.__fhCleanups.length = 0;
        }

        wrapper.querySelectorAll('audio, video').forEach(function (media) {
            try {
                media.pause();
            } catch (_) {}

            try {
                media.removeAttribute('src');
            } catch (_) {}

            media.querySelectorAll('source').forEach(function (source) {
                source.removeAttribute('src');
            });

            try {
                media.load();
            } catch (_) {}
        });

        wrapper.querySelectorAll('iframe').forEach(function (frame) {
            frame.removeAttribute('src');
        });
    }

    function closePlayerSmoothly(wrapper) {
        if (!wrapper || wrapper.__fhClosing) return;

        wrapper.__fhClosing = true;

        wrapper.classList.remove(
            'fh-open',
            'fh-preview-open'
        );

        stopPlayerMedia(wrapper);

        if (window.currentActivePlayer === wrapper) {
            window.currentActivePlayer = null;
        }

        window.setTimeout(function () {
            if (wrapper.parentNode) {
                wrapper.parentNode.removeChild(wrapper);
            }

            wrapper.__fhClosing = false;
        }, CLOSE_DURATION);
    }

    /* ===== URL Parser ===== */
    function getUrlParts(rawHref) {
        try {
            const url = new URL(
                rawHref,
                window.location.href
            );

            let pathname = url.pathname;

            try {
                pathname = decodeURIComponent(pathname);
            } catch (_) {}

            return {
                url,
                pathname,
                host: url.hostname.toLowerCase()
            };
        } catch (_) {
            return null;
        }
    }

    /* ===== Google Drive Link Detection ===== */
    function parseGoogleDriveLink(rawHref) {
        const parts = getUrlParts(rawHref);

        if (!parts) return null;

        const host = parts.host;

        const isGoogleHost =
            host === 'drive.google.com' ||
            host === 'docs.google.com' ||
            host === 'drive.usercontent.google.com';

        if (!isGoogleHost) return null;

        // فولڈر لنکس کو فائل نہ سمجھیں۔
        if (/\/folders\//i.test(parts.pathname)) {
            return null;
        }

        let fileId = '';
        let fileKind = '';

        let match = parts.pathname.match(
            /\/(document|spreadsheets|presentation|forms|file)\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{10,})/i
        );

        if (match) {
            fileKind = match[1].toLowerCase();
            fileId = match[2];
        } else {
            match = parts.pathname.match(
                /\/d\/([A-Za-z0-9_-]{10,})/i
            );

            if (match) {
                fileId = match[1];
            }
        }

        // پرانے Google Drive لنکس: open?id= اور uc?id=
        if (!fileId) {
            const queryId = parts.url.searchParams.get('id');

            if (
                queryId &&
                /^[A-Za-z0-9_-]{10,}$/.test(queryId)
            ) {
                fileId = queryId;
            }
        }

        if (!fileId) return null;

        return {
            id: fileId,
            kind: fileKind,
            resourcekey:
                parts.url.searchParams.get('resourcekey') || '',
            authuser:
                parts.url.searchParams.get('authuser') || ''
        };
    }

    function addGoogleParams(url, info) {
        if (info.resourcekey) {
            url.searchParams.set(
                'resourcekey',
                info.resourcekey
            );
        }

        if (info.authuser) {
            url.searchParams.set(
                'authuser',
                info.authuser
            );
        }

        return url.toString();
    }

    /* ===== Google Drive Preview URL ===== */
    function buildGooglePreviewUrl(info) {
        const url = new URL(
            'https://drive.google.com/file/d/' +
            encodeURIComponent(info.id) +
            '/preview'
        );

        return addGoogleParams(url, info);
    }

    /* ===== Google Direct Download URL ===== */
    function buildGoogleDownloadUrl(info) {
        const exportFormats = {
            document: 'docx',
            spreadsheets: 'xlsx',
            presentation: 'pptx'
        };

        // Google Docs, Sheets اور Slides کے لیے مناسب فارمیٹ۔
        if (exportFormats[info.kind]) {
            const exportUrl = new URL(
                'https://docs.google.com/' +
                info.kind +
                '/d/' +
                encodeURIComponent(info.id) +
                '/export'
            );

            exportUrl.searchParams.set(
                'format',
                exportFormats[info.kind]
            );

            return addGoogleParams(exportUrl, info);
        }

        // اپ لوڈ شدہ Google Drive فائلوں کا ڈائریکٹ ڈاؤن لوڈ۔
        const downloadUrl = new URL(
            'https://drive.usercontent.google.com/download'
        );

        downloadUrl.searchParams.set('id', info.id);
        downloadUrl.searchParams.set('export', 'download');

        return addGoogleParams(downloadUrl, info);
    }

    /* ===== YouTube Link Detection ===== */
    function getYoutubeId(rawHref) {
        const parts = getUrlParts(rawHref);

        if (!parts) return null;

        const host = parts.host;
        let videoId = '';

        if (host === 'youtu.be') {
            videoId =
                parts.pathname.split('/').filter(Boolean)[0] || '';
        } else if (
            host === 'youtube.com' ||
            host.endsWith('.youtube.com') ||
            host === 'youtube-nocookie.com' ||
            host.endsWith('.youtube-nocookie.com')
        ) {
            if (parts.url.pathname === '/watch') {
                videoId =
                    parts.url.searchParams.get('v') || '';
            } else {
                const match = parts.pathname.match(
                    /^\/(?:embed|v|shorts|live)\/([^/]+)/i
                );

                if (match) {
                    videoId = match[1];
                }
            }
        }

        return /^[A-Za-z0-9_-]{11}$/.test(videoId)
            ? videoId
            : null;
    }

    /* ===== Facebook Video Detection ===== */
    function isFacebookVideoUrl(rawHref) {
        const parts = getUrlParts(rawHref);

        if (!parts) return false;

        const host = parts.host;

        const isFacebookHost =
            host === 'fb.watch' ||
            host.endsWith('.fb.watch') ||
            host === 'facebook.com' ||
            host.endsWith('.facebook.com');

        if (!isFacebookHost) return false;

        return (
            host.endsWith('fb.watch') ||
            /\/(videos?|watch|reel|reels|share\/v)(\/|$)/i.test(
                parts.pathname
            ) ||
            /\/video\.php$/i.test(parts.pathname)
        );
    }

    /* ===== File Type Detection ===== */
    function getFileTypeFlags(
        rawHref,
        linkText,
        googleInfo
    ) {
        const parts = getUrlParts(rawHref);

        const pathname = parts
            ? parts.pathname
            : rawHref;

        const text = (linkText || '').toLowerCase();

        function hasTypeWord(words) {
            return words.some(function (word) {
                return new RegExp(
                    '(^|[^a-z0-9])' +
                    word +
                    '([^a-z0-9]|$)',
                    'i'
                ).test(text);
            });
        }

        return {
            isAudioFile:
                AUDIO_EXTENSIONS.test(pathname) ||
                (
                    !!googleInfo &&
                    hasTypeWord([
                        'mp3',
                        'm4a',
                        'aac',
                        'wav',
                        'ogg',
                        'opus',
                        'flac',
                        'wma'
                    ])
                ),

            isVideoFile:
                VIDEO_EXTENSIONS.test(pathname) ||
                (
                    !!googleInfo &&
                    hasTypeWord([
                        'mp4',
                        '3gp',
                        'webm',
                        'mkv',
                        'avi',
                        'ogv',
                        'm4v',
                        'mov'
                    ])
                ),

            isPdfFile:
                PDF_EXTENSIONS.test(pathname) ||
                (
                    !!googleInfo &&
                    hasTypeWord(['pdf'])
                ),

            isImageFile:
                IMAGE_EXTENSIONS.test(pathname) ||
                (
                    !!googleInfo &&
                    hasTypeWord([
                        'jpg',
                        'jpeg',
                        'png',
                        'gif',
                        'webp',
                        'avif',
                        'bmp'
                    ])
                )
        };
    }

    /* ===== Iframe Helper ===== */
    function createIframe(src, title) {
        const iframe = createElement('iframe');

        iframe.src = src;
        iframe.title = title || 'Media preview';

        iframe.setAttribute('allowfullscreen', '');

        iframe.setAttribute(
            'allow',
            'autoplay; fullscreen; encrypted-media; picture-in-picture'
        );

        iframe.setAttribute('loading', 'lazy');

        iframe.setAttribute(
            'referrerpolicy',
            'strict-origin-when-cross-origin'
        );

        return iframe;
    }

    /* ===== Preview Dropdown Toggle ===== */
    function setupPreviewToggle(
        wrapper,
        previewBox,
        readButton,
        previewUrl,
        mediaClass,
        title
    ) {
        let previewInner = null;

        const defaultLabel =
            readButton.querySelector('span')?.textContent ||
            'مطالعہ';

        readButton.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();

            // پری ویو پہلے سے کھلا ہو تو صرف پری ویو بند کریں۔
            // پورا ڈراپ ڈاؤن بند نہیں ہوگا۔
            if (previewInner) {
                previewInner.remove();
                previewInner = null;

                wrapper.classList.remove('fh-preview-open');

                setButtonContent(
                    readButton,
                    'fa-solid fa-book-open',
                    defaultLabel
                );

                return;
            }

            previewInner = createElement(
                'div',
                'fh-iframe-inner ' + mediaClass
            );

            previewInner.appendChild(
                createIframe(previewUrl, title)
            );

            previewBox.appendChild(previewInner);

            wrapper.classList.add('fh-preview-open');

            setButtonContent(
                readButton,
                'fa-solid fa-xmark',
                'بند کریں'
            );
        });
    }

    /* ===== Google Drive Player ===== */
    function addGooglePlayer(
        card,
        rawHref,
        googleInfo,
        flags
    ) {
        const shell = createPlayerShell();

        const mediaWrapper = createElement(
            'div',
            'fh-media-wrapper'
        );

        const actions = createElement(
            'div',
            'fh-pdf-actions'
        );

        const previewBox = createElement(
            'div',
            'fh-dynamic-iframe-box'
        );

        let actionLabel = 'مطالعہ';
        let actionIcon = 'fa-solid fa-book-open';

        let mediaClass = flags.isPdfFile
            ? 'fh-type-pdf'
            : 'fh-type-document';

        if (flags.isAudioFile || flags.isVideoFile) {
            actionLabel = 'چلائیں';
            actionIcon = 'fa-solid fa-play';

            mediaClass = flags.isAudioFile
                ? 'fh-type-audio'
                : 'fh-type-video';

        } else if (flags.isImageFile) {
            actionLabel = 'دیکھیں';
            actionIcon = 'fa-solid fa-eye';

            mediaClass = 'fh-type-image';
        }

        const readButton = createActionButton(
            'button',
            'fh-action-btn fh-btn-read',
            actionIcon,
            actionLabel
        );

        const downloadButton = createActionButton(
            'a',
            'fh-action-btn fh-btn-download fh-google-download-btn',
            'fa-solid fa-download',
            'ڈائریکٹ ڈاؤن لوڈ',
            buildGoogleDownloadUrl(googleInfo)
        );

        downloadButton.setAttribute(
            'aria-label',
            'گوگل ڈرائیو فائل ڈاؤن لوڈ کریں'
        );

        actions.append(
            readButton,
            downloadButton
        );

        mediaWrapper.append(
            actions,
            previewBox
        );

        shell.inner.appendChild(mediaWrapper);

        // ضروری: ڈراپ ڈاؤن فوراً کھلے تاکہ دونوں بٹن نظر آئیں۔
        openPlayer(card, shell.wrapper);

        setupPreviewToggle(
            shell.wrapper,
            previewBox,
            readButton,
            buildGooglePreviewUrl(googleInfo),
            mediaClass,
            'Google Drive file preview'
        );
    }

    /* ===== PDF Player ===== */
    function addPdfPlayer(card, rawHref) {
        const shell = createPlayerShell();

        const mediaWrapper = createElement(
            'div',
            'fh-media-wrapper'
        );

        const actions = createElement(
            'div',
            'fh-pdf-actions'
        );

        const previewBox = createElement(
            'div',
            'fh-dynamic-iframe-box'
        );

        const readButton = createActionButton(
            'button',
            'fh-action-btn fh-btn-read',
            'fa-solid fa-book-open',
            'مطالعہ'
        );

        const downloadButton = createActionButton(
            'a',
            'fh-action-btn fh-btn-download',
            'fa-solid fa-download',
            'ڈاؤن لوڈ لنک',
            rawHref
        );

        actions.append(
            readButton,
            downloadButton
        );

        mediaWrapper.append(
            actions,
            previewBox
        );

        shell.inner.appendChild(mediaWrapper);

        openPlayer(card, shell.wrapper);

        const viewerUrl =
            'https://docs.google.com/gview?embedded=true&url=' +
            encodeURIComponent(rawHref);

        setupPreviewToggle(
            shell.wrapper,
            previewBox,
            readButton,
            viewerUrl,
            'fh-type-pdf',
            'PDF document preview'
        );
    }

    /* ===== Image Player ===== */
    function addImagePlayer(card, rawHref) {
        const shell = createPlayerShell();

        const mediaWrapper = createElement(
            'div',
            'fh-media-wrapper'
        );

        const image = createElement(
            'img',
            'image-preview'
        );

        image.src = rawHref;
        image.alt = 'Image preview';
        image.loading = 'lazy';
        image.decoding = 'async';

        image.addEventListener(
            'error',
            function () {
                image.alt = 'تصویر لوڈ نہیں ہو سکی';
                image.classList.add('fh-media-error');
            },
            { once: true }
        );

        mediaWrapper.appendChild(image);

        shell.inner.appendChild(mediaWrapper);

        openPlayer(card, shell.wrapper);
    }

    /* ===== Audio Seek Function ===== */
    function seekAudio(audio, amount) {
        if (!audio) return;

        try {
            const current = Number.isFinite(audio.currentTime)
                ? audio.currentTime
                : 0;

            const duration =
                Number.isFinite(audio.duration) &&
                audio.duration > 0
                    ? audio.duration
                    : Infinity;

            audio.currentTime = Math.max(
                0,
                Math.min(duration, current + amount)
            );

        } catch (_) {
            // آڈیو میٹا ڈیٹا دستیاب نہ ہو تو خرابی نظر انداز کریں۔
        }
    }

    /* ===== Improved Skip Controls ===== */
    function setupSkipButton(
        button,
        audio,
        amount,
        wrapper
    ) {
        let holdTimer = null;
        let repeatTimer = null;

        let pointerDown = false;
        let longPress = false;
        let activePointerId = null;

        function clearTimers() {
            if (holdTimer) {
                window.clearTimeout(holdTimer);
            }

            if (repeatTimer) {
                window.clearInterval(repeatTimer);
            }

            holdTimer = null;
            repeatTimer = null;
        }

        function finish(event, canceled) {
            if (!pointerDown) return;

            if (
                event &&
                activePointerId !== null &&
                event.pointerId !== undefined &&
                event.pointerId !== activePointerId
            ) {
                return;
            }

            pointerDown = false;

            clearTimers();

            button.classList.remove(
                'long-press-active'
            );

            if (!longPress && !canceled) {
                seekAudio(audio, amount);
            }

            longPress = false;
            activePointerId = null;
        }

        function onPointerDown(event) {
            if (
                event.pointerType === 'mouse' &&
                event.button !== 0
            ) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();

            clearTimers();

            pointerDown = true;
            longPress = false;
            activePointerId = event.pointerId;

            try {
                button.setPointerCapture(event.pointerId);
            } catch (_) {}

            holdTimer = window.setTimeout(function () {
                if (!pointerDown) return;

                longPress = true;

                button.classList.add(
                    'long-press-active'
                );

                seekAudio(audio, amount);

                repeatTimer = window.setInterval(
                    function () {
                        seekAudio(audio, amount);
                    },
                    220
                );

            }, 420);
        }

        function onPointerUp(event) {
            event.stopPropagation();
            finish(event, false);
        }

        function onPointerCancel(event) {
            event.stopPropagation();
            finish(event, true);
        }

        function onKeyboardClick(event) {
            if (event.detail === 0) {
                event.preventDefault();
                event.stopPropagation();

                seekAudio(audio, amount);
            }
        }

        button.addEventListener(
            'pointerdown',
            onPointerDown
        );

        button.addEventListener(
            'pointerup',
            onPointerUp
        );

        button.addEventListener(
            'pointercancel',
            onPointerCancel
        );

        button.addEventListener(
            'lostpointercapture',
            onPointerCancel
        );

        button.addEventListener(
            'click',
            onKeyboardClick
        );

        wrapper.__fhCleanups.push(function () {
            clearTimers();

            pointerDown = false;

            button.classList.remove(
                'long-press-active'
            );
        });
    }

    /* ===== Professional Audio Player ===== */
    function addAudioPlayer(card, rawHref) {
        const shell = createPlayerShell();

        const mediaWrapper = createElement(
            'div',
            'fh-media-wrapper'
        );

        // پہلا حصہ: آڈیو بار
        const audio = createElement(
            'audio',
            'fh-inline-audio'
        );

        audio.controls = true;
        audio.preload = 'metadata';
        audio.src = rawHref;

        audio.setAttribute('playsinline', '');
        audio.setAttribute('aria-label', 'Audio player');

        // دوسرا حصہ: اسکیپ کنٹرولز
        const controls = createElement(
            'div',
            'fh-controls'
        );

        const skipBack = createActionButton(
            'button',
            'fh-skip-btn fh-skip-backward',
            'fa-solid fa-rotate-left',
            '10s'
        );

        const loader = createElement(
            'div',
            'fh-capsule-loader fh-loading'
        );

        loader.setAttribute('role', 'status');

        loader.setAttribute(
            'aria-label',
            'آڈیو لوڈ ہو رہی ہے'
        );

        for (let i = 0; i < 3; i++) {
            loader.appendChild(
                createElement('span', 'fh-bar')
            );
        }

        const skipForward = createActionButton(
            'button',
            'fh-skip-btn fh-skip-forward',
            'fa-solid fa-rotate-right',
            '10s'
        );

        skipBack.setAttribute(
            'aria-label',
            '10 سیکنڈ پیچھے'
        );

        skipForward.setAttribute(
            'aria-label',
            '10 سیکنڈ آگے'
        );

        controls.append(
            skipBack,
            loader,
            skipForward
        );

        // تیسرا حصہ: محدود چوڑائی والا ڈاؤن لوڈ بٹن
        const actions = createElement(
            'div',
            'fh-audio-actions'
        );

        const downloadButton = createActionButton(
            'a',
            'fh-action-btn fh-btn-download fh-audio-download-btn',
            'fa-solid fa-download',
            'ڈاؤن لوڈ آڈیو',
            rawHref
        );

        downloadButton.setAttribute(
            'aria-label',
            'آڈیو فائل ڈاؤن لوڈ کریں'
        );

        actions.appendChild(downloadButton);

        // درست ترتیب: Audio → Controls → Download
        mediaWrapper.append(
            audio,
            controls,
            actions
        );

        shell.inner.appendChild(mediaWrapper);

        /* Loader States */
        function setLoaderState(state) {
            loader.className =
                'fh-capsule-loader' +
                (state ? ' ' + state : '');

            if (state === 'fh-loading') {
                loader.setAttribute(
                    'aria-label',
                    'آڈیو لوڈ ہو رہی ہے'
                );
            } else if (state === 'fh-playing') {
                loader.setAttribute(
                    'aria-label',
                    'آڈیو چل رہی ہے'
                );
            } else if (state === 'fh-error') {
                loader.setAttribute(
                    'aria-label',
                    'آڈیو لوڈ نہیں ہو سکی'
                );
            } else {
                loader.setAttribute(
                    'aria-label',
                    'آڈیو تیار ہے'
                );
            }
        }

        audio.addEventListener(
            'loadstart',
            function () {
                setLoaderState('fh-loading');
            }
        );

        audio.addEventListener(
            'waiting',
            function () {
                setLoaderState('fh-loading');
            }
        );

        audio.addEventListener(
            'stalled',
            function () {
                setLoaderState('fh-loading');
            }
        );

        audio.addEventListener(
            'canplay',
            function () {
                if (audio.paused) {
                    setLoaderState('');
                }
            }
        );

        audio.addEventListener(
            'playing',
            function () {
                setLoaderState('fh-playing');
            }
        );

        audio.addEventListener(
            'pause',
            function () {
                if (!audio.error) {
                    setLoaderState('');
                }
            }
        );

        audio.addEventListener(
            'ended',
            function () {
                setLoaderState('');
            }
        );

        audio.addEventListener(
            'error',
            function () {
                setLoaderState('fh-error');
            }
        );

        setupSkipButton(
            skipBack,
            audio,
            -10,
            shell.wrapper
        );

        setupSkipButton(
            skipForward,
            audio,
            10,
            shell.wrapper
        );

        openPlayer(card, shell.wrapper);
    }

    /* ===== Direct Video Player ===== */
    function addVideoPlayer(card, rawHref) {
        const shell = createPlayerShell();

        const mediaWrapper = createElement(
            'div',
            'fh-media-wrapper'
        );

        const video = createElement('video');

        video.controls = true;
        video.preload = 'metadata';
        video.playsInline = true;
        video.src = rawHref;

        video.style.width = '100%';
        video.style.borderRadius = '12px';

        video.setAttribute(
            'aria-label',
            'Video player'
        );

        mediaWrapper.appendChild(video);

        shell.inner.appendChild(mediaWrapper);

        openPlayer(card, shell.wrapper);
    }

    /* ===== YouTube & Facebook Player ===== */
    function addEmbeddedVideoPlayer(
        card,
        iframeUrl,
        title
    ) {
        const shell = createPlayerShell();

        const mediaWrapper = createElement(
            'div',
            'fh-media-wrapper'
        );

        const videoBox = createElement(
            'div',
            'fh-iframe-container-video'
        );

        videoBox.appendChild(
            createIframe(iframeUrl, title)
        );

        mediaWrapper.appendChild(videoBox);

        shell.inner.appendChild(mediaWrapper);

        openPlayer(card, shell.wrapper);
    }

    /* ===== Main Delegated Click Handler ===== */
    function handleMediaLinkClick(event) {
        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }

        let eventTarget = event.target;

        if (
            eventTarget &&
            eventTarget.nodeType !== 1
        ) {
            eventTarget = eventTarget.parentElement;
        }

        if (
            !eventTarget ||
            typeof eventTarget.closest !== 'function'
        ) {
            return;
        }

        // پلیئر کے اندر ڈاؤن لوڈ لنکس کو دوبارہ نہ پکڑیں۔
        if (
            eventTarget.closest(
                '.fh-card-player-dropdown'
            )
        ) {
            return;
        }

        const targetLink = eventTarget.closest(
            '.link-segment-container a'
        );

        if (!targetLink || !targetLink.href) {
            return;
        }

        const originalHref = targetLink.href;

        const googleInfo = parseGoogleDriveLink(
            originalHref
        );

        const youtubeId = getYoutubeId(
            originalHref
        );

        const isFacebookVideo = isFacebookVideoUrl(
            originalHref
        );

        const linkText = (
            targetLink.textContent ||
            targetLink.innerText ||
            ''
        ).trim();

        const flags = getFileTypeFlags(
            originalHref,
            linkText,
            googleInfo
        );

        const isMedia =
            flags.isAudioFile ||
            flags.isVideoFile ||
            !!youtubeId ||
            isFacebookVideo;

        const isPreviewFile =
            flags.isPdfFile ||
            flags.isImageFile;

        if (
            !googleInfo &&
            !isMedia &&
            !isPreviewFile
        ) {
            return;
        }

        const targetCard = targetLink.closest(
            '.link-segment-container'
        );

        if (!targetCard) return;

        event.preventDefault();

        const existingPlayer = targetCard.querySelector(
            '.fh-card-player-dropdown'
        );

        // اسی کارڈ کے لنک پر دوبارہ کلک: پلیئر بند کریں۔
        if (existingPlayer) {
            closePlayerSmoothly(existingPlayer);
            return;
        }

        // ایک وقت میں صرف ایک فعال پلیئر۔
        if (
            window.currentActivePlayer &&
            window.currentActivePlayer !== existingPlayer
        ) {
            closePlayerSmoothly(
                window.currentActivePlayer
            );
        }

        /* ===== Google Drive ===== */
        if (googleInfo) {
            addGooglePlayer(
                targetCard,
                originalHref,
                googleInfo,
                flags
            );

        /* ===== Audio ===== */
        } else if (flags.isAudioFile) {
            addAudioPlayer(
                targetCard,
                originalHref
            );

        /* ===== Direct Video ===== */
        } else if (flags.isVideoFile) {
            addVideoPlayer(
                targetCard,
                originalHref
            );

        /* ===== YouTube ===== */
        } else if (youtubeId) {
            addEmbeddedVideoPlayer(
                targetCard,
                'https://www.youtube-nocookie.com/embed/' +
                    youtubeId +
                    '?rel=0',
                'YouTube video player'
            );

        /* ===== Facebook ===== */
        } else if (isFacebookVideo) {
            const facebookEmbedUrl =
                'https://www.facebook.com/plugins/video.php?href=' +
                encodeURIComponent(originalHref) +
                '&show_text=false&width=640&autoplay=false';

            addEmbeddedVideoPlayer(
                targetCard,
                facebookEmbedUrl,
                'Facebook video player'
            );

        /* ===== Images ===== */
        } else if (flags.isImageFile) {
            addImagePlayer(
                targetCard,
                originalHref
            );

        /* ===== PDF ===== */
        } else if (flags.isPdfFile) {
            addPdfPlayer(
                targetCard,
                originalHref
            );
        }
    }

    /* ===== Initialize ===== */
    window.__fhMediaPlayerClickHandler =
        handleMediaLinkClick;

    document.addEventListener(
        'click',
        handleMediaLinkClick,
        false
    );

})();
