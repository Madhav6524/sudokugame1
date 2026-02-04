/* ========================================
   SUDOKU SOLVER & GAME - JAVASCRIPT
   Complete game logic and algorithms
   ======================================== */

// ==========================================
// GLOBAL STATE
// ==========================================

const state = {
    // Solver state
    solverGrid: Array(9).fill().map(() => Array(9).fill(0)),
    solverOriginal: Array(9).fill().map(() => Array(9).fill(false)),
    solverSolution: null,
    solvingSteps: [],
    currentStep: 0,
    autoPlayInterval: null,

    // Game state
    gameGrid: Array(9).fill().map(() => Array(9).fill(0)),
    gameSolution: Array(9).fill().map(() => Array(9).fill(0)),
    gameOriginal: Array(9).fill().map(() => Array(9).fill(false)),
    selectedCell: null,
    selectedNumber: null,
    mistakes: 0,
    maxMistakes: 3,
    timerInterval: null,
    elapsedTime: 0,
    currentDifficulty: 'easy',
    gameActive: false,

    // Theme (default light)
    isDarkMode: false
};

// ==========================================
// INITIALIZATION
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    initializeSolverGrid();
    initializeGameGrid();
    initializeUpload();
    loadBestScores();
    loadTheme();
    setupKeyboardControls();
});

/**
 * Initialize the solver grid with editable cells
 */
function initializeSolverGrid() {
    const grid = document.getElementById('solver-grid');
    grid.innerHTML = '';

    for (let i = 0; i < 81; i++) {
        const row = Math.floor(i / 9);
        const col = i % 9;
        const cell = document.createElement('div');
        cell.className = 'sudoku-cell';
        cell.dataset.row = row;
        cell.dataset.col = col;

        const input = document.createElement('input');
        input.type = 'text';
        input.maxLength = 1;
        input.inputMode = 'numeric';
        input.pattern = '[1-9]';

        input.addEventListener('input', (e) => {
            const value = e.target.value;
            if (value && !/^[1-9]$/.test(value)) {
                e.target.value = '';
                return;
            }
            state.solverGrid[row][col] = value ? parseInt(value) : 0;
            state.solverOriginal[row][col] = value ? true : false;
            updateCellClasses(cell, 'solver');
        });

        input.addEventListener('focus', () => {
            highlightRelatedCells(row, col, 'solver-grid');
        });

        input.addEventListener('blur', () => {
            clearHighlights('solver-grid');
        });

        cell.appendChild(input);
        grid.appendChild(cell);
    }
}

/**
 * Initialize the game grid with clickable cells
 */
function initializeGameGrid() {
    const grid = document.getElementById('game-grid');
    grid.innerHTML = '';

    for (let i = 0; i < 81; i++) {
        const row = Math.floor(i / 9);
        const col = i % 9;
        const cell = document.createElement('div');
        cell.className = 'sudoku-cell';
        cell.dataset.row = row;
        cell.dataset.col = col;

        cell.addEventListener('click', () => handleGameCellClick(row, col, cell));
        grid.appendChild(cell);
    }
}

/**
 * Setup keyboard controls for game mode
 */
function setupKeyboardControls() {
    document.addEventListener('keydown', (e) => {
        if (!state.gameActive) return;

        if (e.key >= '1' && e.key <= '9') {
            selectNumber(parseInt(e.key));
        } else if (e.key === 'Backspace' || e.key === 'Delete') {
            clearCell();
        } else if (e.key === 'Escape') {
            deselectAll();
        }
    });
}

// ==========================================
// SCREEN NAVIGATION
// ==========================================

/**
 * Show specified screen and hide others
 */
function showScreen(screenName) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(`${screenName}-screen`).classList.add('active');

    // Reset states when switching screens
    if (screenName === 'play') {
        loadBestScores();
    }
}

// ==========================================
// THEME TOGGLE
// ==========================================

/**
 * Toggle between dark and light themes
 */
function toggleTheme() {
    state.isDarkMode = !state.isDarkMode;
    document.documentElement.setAttribute('data-theme', state.isDarkMode ? 'dark' : 'light');
    document.querySelector('.theme-icon').textContent = state.isDarkMode ? '🌙' : '☀️';
    localStorage.setItem('sudoku-theme', state.isDarkMode ? 'dark' : 'light');
}

/**
 * Load saved theme preference
 */
function loadTheme() {
    const savedTheme = localStorage.getItem('sudoku-theme');
    if (savedTheme === 'dark') {
        state.isDarkMode = true;
        document.documentElement.setAttribute('data-theme', 'dark');
        document.querySelector('.theme-icon').textContent = '🌙';
    } else {
        // Default to light theme
        state.isDarkMode = false;
        document.documentElement.setAttribute('data-theme', 'light');
        document.querySelector('.theme-icon').textContent = '☀️';
    }
}

// ==========================================
// SOLVER MODE - TAB SWITCHING
// ==========================================

/**
 * Switch between manual entry, sample puzzles, and image upload tabs
 */
function switchSolverTab(tab) {
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');

    const samplesSection = document.getElementById('samples-section');
    const imageSection = document.getElementById('image-upload-section');
    
    samplesSection.classList.add('hidden');
    imageSection.classList.add('hidden');
    
    if (tab === 'samples') {
        samplesSection.classList.remove('hidden');
    } else if (tab === 'image') {
        imageSection.classList.remove('hidden');
    }
}

/**
 * Sample puzzles for different difficulties
 */
const SAMPLE_PUZZLES = {
    easy: [
        [5,3,0,0,7,0,0,0,0],
        [6,0,0,1,9,5,0,0,0],
        [0,9,8,0,0,0,0,6,0],
        [8,0,0,0,6,0,0,0,3],
        [4,0,0,8,0,3,0,0,1],
        [7,0,0,0,2,0,0,0,6],
        [0,6,0,0,0,0,2,8,0],
        [0,0,0,4,1,9,0,0,5],
        [0,0,0,0,8,0,0,7,9]
    ],
    medium: [
        [0,0,0,6,0,0,4,0,0],
        [7,0,0,0,0,3,6,0,0],
        [0,0,0,0,9,1,0,8,0],
        [0,0,0,0,0,0,0,0,0],
        [0,5,0,1,8,0,0,0,3],
        [0,0,0,3,0,6,0,4,5],
        [0,4,0,2,0,0,0,6,0],
        [9,0,3,0,0,0,0,0,0],
        [0,2,0,0,0,0,1,0,0]
    ],
    hard: [
        [0,0,0,0,0,0,0,0,0],
        [0,0,0,0,0,3,0,8,5],
        [0,0,1,0,2,0,0,0,0],
        [0,0,0,5,0,7,0,0,0],
        [0,0,4,0,0,0,1,0,0],
        [0,9,0,0,0,0,0,0,0],
        [5,0,0,0,0,0,0,7,3],
        [0,0,2,0,1,0,0,0,0],
        [0,0,0,0,4,0,0,0,9]
    ],
    expert: [
        [8,0,0,0,0,0,0,0,0],
        [0,0,3,6,0,0,0,0,0],
        [0,7,0,0,9,0,2,0,0],
        [0,5,0,0,0,7,0,0,0],
        [0,0,0,0,4,5,7,0,0],
        [0,0,0,1,0,0,0,3,0],
        [0,0,1,0,0,0,0,6,8],
        [0,0,8,5,0,0,0,1,0],
        [0,9,0,0,0,0,4,0,0]
    ]
};

/**
 * Load a sample puzzle into the solver grid
 */
function loadSamplePuzzle(difficulty) {
    const puzzle = SAMPLE_PUZZLES[difficulty];
    if (!puzzle) return;
    
    clearSolverGrid();
    applySolverGrid(puzzle);
    
    // Switch back to manual tab to show the grid
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(t => t.classList.remove('active'));
    tabs[0].classList.add('active');
    document.getElementById('samples-section').classList.add('hidden');
    
    showMessage(`Loaded ${difficulty} puzzle. Click "Solve" or "Hint" to continue.`, 'success');
}

// ==========================================
// IMAGE UPLOAD & SMART SUDOKU SCANNER
// ==========================================

let opencvReady = false;
let tesseractWorker = null;
let tesseractReady = false;

/**
 * Called when OpenCV.js is loaded
 */
function onOpenCvReady() {
    opencvReady = true;
    console.log('OpenCV.js is ready');
    // Initialize Tesseract worker
    initTesseract();
}

/**
 * Initialize Tesseract OCR worker
 */
async function initTesseract() {
    try {
        console.log('Initializing Tesseract...');
        tesseractWorker = await Tesseract.createWorker('eng');
        
        // Configure for single digit recognition
        await tesseractWorker.setParameters({
            tessedit_char_whitelist: '0123456789',
            tessedit_pageseg_mode: Tesseract.PSM.SINGLE_CHAR,
        });
        
        tesseractReady = true;
        console.log('Tesseract OCR is ready!');
    } catch (error) {
        console.error('Failed to initialize Tesseract:', error);
        tesseractReady = false;
    }
}

/**
 * Initialize image upload functionality
 */
function initializeUpload() {
    const uploadArea = document.getElementById('upload-area');
    const imageInput = document.getElementById('image-input');

    if (!uploadArea || !imageInput) return;

    uploadArea.addEventListener('click', () => imageInput.click());

    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        const file = e.dataTransfer.files[0];
        if (file) handleImageFile(file);
    });

    imageInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) handleImageFile(file);
    });
}

/**
 * Handle uploaded image file
 */
function handleImageFile(file) {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    if (!validTypes.includes(file.type)) {
        showMessage('Please upload a PNG or JPG image.', 'error');
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        showMessage('Image size must be less than 10MB.', 'error');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const preview = document.getElementById('image-preview');
        const container = document.getElementById('image-preview-container');
        preview.src = e.target.result;
        container.classList.remove('hidden');
        document.getElementById('upload-area').classList.add('hidden');
        processSudokuImage(e.target.result);
    };
    reader.readAsDataURL(file);
}

/**
 * Process Sudoku image using OpenCV and TensorFlow
 */
async function processSudokuImage(imageData) {
    const ocrStatus = document.getElementById('ocr-status');
    ocrStatus.classList.remove('hidden');
    ocrStatus.innerHTML = `<div class="loader"></div><span>Initializing scanner...</span>`;

    try {
        // Wait for OpenCV to be ready
        let waitCount = 0;
        while (!opencvReady && waitCount < 50) {
            await new Promise(r => setTimeout(r, 100));
            waitCount++;
        }

        if (!opencvReady) {
            throw new Error('OpenCV not loaded. Please refresh and try again.');
        }

        // Also ensure Tesseract OCR is ready before scanning
        waitCount = 0;
        while (!tesseractReady && waitCount < 100) {
            await new Promise(r => setTimeout(r, 100));
            waitCount++;
        }

        if (!tesseractReady) {
            throw new Error('OCR engine not ready. Check your internet connection or reload the page.');
        }

        ocrStatus.innerHTML = `<div class="loader"></div><span>Detecting grid...</span>`;

        // Load image into canvas
        const img = await loadImage(imageData);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        // Process with OpenCV
        const grid = await extractSudokuGrid(canvas);
        
        if (grid) {
            applySolverGrid(grid);
            showMessage('Puzzle detected! Please review and correct any errors.', 'success');
        } else {
            showMessage('Could not detect grid. Please enter manually.', 'error');
        }

    } catch (error) {
        console.error('Scanner Error:', error);
        showMessage('Scanning failed: ' + error.message, 'error');
    } finally {
        ocrStatus.classList.add('hidden');
    }
}

/**
 * Load image from data URL
 */
function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

/**
 * Extract Sudoku grid using OpenCV
 *
 * Pipeline:
 * 1. Image normalization (resize, grayscale, brightness normalization)
 * 2. Preprocessing (blur + adaptive threshold)
 * 3. Grid detection via contours
 * 4. Perspective correction (warp to perfect square)
 * 5. Grid-line removal using morphology
 * 6. Split into 81 cells + digit recognition
 */
async function extractSudokuGrid(canvas) {
    // STEP 1: IMAGE INPUT & NORMALIZATION
    let src = cv.imread(canvas);
    const normalized = new cv.Mat();
    const gray = new cv.Mat();
    const blur = new cv.Mat();
    const thresh = new cv.Mat();
    const contours = new cv.MatVector();
    const hierarchy = new cv.Mat();

    try {
        // Resize to a reasonable maximum size to normalize scale
        const maxDim = 1024;
        const maxSrcDim = Math.max(src.cols, src.rows);
        if (maxSrcDim > maxDim) {
            const scale = maxDim / maxSrcDim;
            const resized = new cv.Mat();
            const newWidth = Math.round(src.cols * scale);
            const newHeight = Math.round(src.rows * scale);
            cv.resize(src, resized, new cv.Size(newWidth, newHeight), 0, 0, cv.INTER_AREA);
            src.delete();
            src = resized;
        }

        // Convert to grayscale
        cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);

        // Normalize brightness / contrast (CLAHE-style normalization)
        cv.normalize(gray, normalized, 0, 255, cv.NORM_MINMAX);

        // STEP 2: IMAGE PREPROCESSING (blur + adaptive threshold)
        cv.GaussianBlur(normalized, blur, new cv.Size(5, 5), 0);
        cv.adaptiveThreshold(
            blur,
            thresh,
            255,
            cv.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv.THRESH_BINARY_INV,
            11,
            2
        );

        // STEP 3: SUDOKU GRID DETECTION (largest 4-point contour)
        cv.findContours(thresh, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

        let maxArea = 0;
        let gridContour = null;

        for (let i = 0; i < contours.size(); i++) {
            const contour = contours.get(i);
            const area = cv.contourArea(contour);
            const peri = cv.arcLength(contour, true);
            const approx = new cv.Mat();
            cv.approxPolyDP(contour, approx, 0.02 * peri, true);

            if (
                approx.rows === 4 &&
                area > maxArea &&
                area > src.rows * src.cols * 0.1 // ignore tiny boxes
            ) {
                maxArea = area;
                if (gridContour) gridContour.delete();
                gridContour = approx.clone();
            }
            approx.delete();
        }

        if (!gridContour) {
            throw new Error('Could not find Sudoku grid in image');
        }

        // STEP 4: PERSPECTIVE CORRECTION (warp to fixed square)
        const corners = getOrderedCorners(gridContour);
        const warped = warpPerspective(src, corners, 450, 450);

        // STEP 5: GRID LINE REMOVAL (morphological operations on warped grid)
        const warpedGray = new cv.Mat();
        const warpedBlur = new cv.Mat();
        const warpedThresh = new cv.Mat();
        cv.cvtColor(warped, warpedGray, cv.COLOR_RGBA2GRAY);
        cv.GaussianBlur(warpedGray, warpedBlur, new cv.Size(3, 3), 0);
        cv.adaptiveThreshold(
            warpedBlur,
            warpedThresh,
            255,
            cv.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv.THRESH_BINARY_INV,
            11,
            2
        );

        const cellSize = Math.floor(warped.cols / 9);

        // Horizontal grid lines
        const horizontalKernel = cv.getStructuringElement(
            cv.MORPH_RECT,
            new cv.Size(Math.max(3, Math.floor(cellSize * 0.7)), 1)
        );
        const horizontalLines = new cv.Mat();
        cv.erode(warpedThresh, horizontalLines, horizontalKernel);
        cv.dilate(horizontalLines, horizontalLines, horizontalKernel);

        // Vertical grid lines
        const verticalKernel = cv.getStructuringElement(
            cv.MORPH_RECT,
            new cv.Size(1, Math.max(3, Math.floor(cellSize * 0.7)))
        );
        const verticalLines = new cv.Mat();
        cv.erode(warpedThresh, verticalLines, verticalKernel);
        cv.dilate(verticalLines, verticalLines, verticalKernel);

        // Combine and subtract grid lines from thresholded image
        const gridLines = new cv.Mat();
        const digitsOnly = new cv.Mat();
        cv.add(horizontalLines, verticalLines, gridLines);
        cv.subtract(warpedThresh, gridLines, digitsOnly);

        horizontalKernel.delete();
        verticalKernel.delete();
        horizontalLines.delete();
        verticalLines.delete();
        gridLines.delete();
        warpedGray.delete();
        warpedBlur.delete();
        warpedThresh.delete();

        // STEP 6 & 7: SPLIT INTO 81 CELLS + DIGIT RECOGNITION
        const grid = await extractCellsAndRecognize(digitsOnly);

        // Cleanup
        gridContour.delete();
        warped.delete();
        digitsOnly.delete();

        return grid;
    } finally {
        src.delete();
        normalized.delete();
        gray.delete();
        blur.delete();
        thresh.delete();
        contours.delete();
        hierarchy.delete();
    }
}

/**
 * Order corner points: top-left, top-right, bottom-right, bottom-left
 */
function getOrderedCorners(contour) {
    const points = [];
    for (let i = 0; i < 4; i++) {
        points.push({
            x: contour.data32S[i * 2],
            y: contour.data32S[i * 2 + 1]
        });
    }

    // Sort by sum and difference to get ordered corners
    const sumSorted = [...points].sort((a, b) => (a.x + a.y) - (b.x + b.y));
    const diffSorted = [...points].sort((a, b) => (a.y - a.x) - (b.y - b.x));

    return {
        topLeft: sumSorted[0],
        bottomRight: sumSorted[3],
        topRight: diffSorted[0],
        bottomLeft: diffSorted[3]
    };
}

/**
 * Warp perspective to get a square grid
 */
function warpPerspective(src, corners, width, height) {
    const srcPts = cv.matFromArray(4, 1, cv.CV_32FC2, [
        corners.topLeft.x, corners.topLeft.y,
        corners.topRight.x, corners.topRight.y,
        corners.bottomRight.x, corners.bottomRight.y,
        corners.bottomLeft.x, corners.bottomLeft.y
    ]);

    const dstPts = cv.matFromArray(4, 1, cv.CV_32FC2, [
        0, 0,
        width, 0,
        width, height,
        0, height
    ]);

    const M = cv.getPerspectiveTransform(srcPts, dstPts);
    const dst = new cv.Mat();
    cv.warpPerspective(src, dst, M, new cv.Size(width, height));

    srcPts.delete();
    dstPts.delete();
    M.delete();

    return dst;
}

/**
 * Extract individual cells and recognize digits using Tesseract OCR
 */
async function extractCellsAndRecognize(warped) {
    const cellSize = Math.floor(warped.cols / 9);
    const grid = [];

    // STEP 6: ensure we have a single-channel image for processing
    const gray = new cv.Mat();
    if (warped.type() === cv.CV_8UC1) {
        // Already grayscale / binary
        warped.copyTo(gray);
    } else {
        cv.cvtColor(warped, gray, cv.COLOR_RGBA2GRAY);
    }
    
    const ocrStatus = document.getElementById('ocr-status');
    
    // Wait for Tesseract to be ready
    let waitCount = 0;
    while (!tesseractReady && waitCount < 100) {
        await new Promise(r => setTimeout(r, 100));
        waitCount++;
    }

    for (let row = 0; row < 9; row++) {
        const gridRow = [];
        for (let col = 0; col < 9; col++) {
            const cellNum = row * 9 + col + 1;
            ocrStatus.innerHTML = `<div class="loader"></div><span>Reading cell ${cellNum}/81...</span>`;

            // Extract cell with moderate margin to avoid grid lines but keep digits
            const margin = Math.floor(cellSize * 0.18);
            const x = col * cellSize + margin;
            const y = row * cellSize + margin;
            const w = cellSize - margin * 2;
            const h = cellSize - margin * 2;

            // Ensure bounds are valid
            const safeX = Math.max(0, Math.min(x, gray.cols - w));
            const safeY = Math.max(0, Math.min(y, gray.rows - h));
            const safeW = Math.min(w, gray.cols - safeX);
            const safeH = Math.min(h, gray.rows - safeY);

            const cell = gray.roi(new cv.Rect(safeX, safeY, safeW, safeH));

            // Quick binary check to aggressively filter out empty / noisy cells
            const binary = new cv.Mat();
            cv.threshold(cell, binary, 0, 255, cv.THRESH_BINARY_INV + cv.THRESH_OTSU);

            const nonZeroPixels = cv.countNonZero(binary);
            const totalPixels = binary.rows * binary.cols;
            const fillRatio = nonZeroPixels / totalPixels;

            // If cell is almost empty or almost full (mostly lines), treat as empty
            if (fillRatio < 0.01 || fillRatio > 0.80) {
                gridRow.push(0);
                cell.delete();
                binary.delete();
                continue;
            }

            // Preprocess: clean the binary digit region
            const cleanedCell = preprocessCell(binary);

            // Recognize digit using Tesseract OCR (with our improved logic)
            const digit = await recognizeDigitWithTesseract(cleanedCell);
            gridRow.push(digit);

            cell.delete();
            binary.delete();
            cleanedCell.delete();
        }
        grid.push(gridRow);
    }

    gray.delete();
    return grid;
}

/**
 * Preprocess a cell to clean it up for OCR
 */
function preprocessCell(cell) {
    // Normalize contrast
    const normalized = new cv.Mat();
    cv.normalize(cell, normalized, 0, 255, cv.NORM_MINMAX);
    
    // Apply Gaussian blur to reduce noise
    const blurred = new cv.Mat();
    cv.GaussianBlur(normalized, blurred, new cv.Size(3, 3), 0);
    normalized.delete();
    
    return blurred;
}

/**
 * Recognize a single digit from cell image using Tesseract OCR
 */
async function recognizeDigitWithTesseract(cellMat) {
    try {
        // Apply threshold to get binary image
        const thresh = new cv.Mat();
        cv.threshold(cellMat, thresh, 0, 255, cv.THRESH_BINARY_INV + cv.THRESH_OTSU);
        
        // Apply morphological opening to remove noise (small dots/lines)
        const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(2, 2));
        const cleaned = new cv.Mat();
        cv.morphologyEx(thresh, cleaned, cv.MORPH_OPEN, kernel);
        kernel.delete();
        thresh.delete();
        
        // Count non-zero pixels after cleanup
        const nonZero = cv.countNonZero(cleaned);
        const totalPixels = cleaned.rows * cleaned.cols;
        const fillRatio = nonZero / totalPixels;
        
        // If cell is mostly empty (< 2% filled) or too full (noise), return 0
        if (fillRatio < 0.02 || fillRatio > 0.85) {
            cleaned.delete();
            return 0;
        }
        
        // Find contours to locate the digit
        const contours = new cv.MatVector();
        const hierarchy = new cv.Mat();
        cv.findContours(cleaned, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
        
        // Find the largest contour (the digit)
        let maxArea = 0;
        let maxIdx = -1;
        for (let i = 0; i < contours.size(); i++) {
            const area = cv.contourArea(contours.get(i));
            if (area > maxArea) {
                maxArea = area;
                maxIdx = i;
            }
        }
        
        // If no significant contour found, return 0
        if (maxIdx === -1 || maxArea < 30) {
            cleaned.delete();
            contours.delete();
            hierarchy.delete();
            return 0;
        }
        
        // Get bounding rect of the digit
        const rect = cv.boundingRect(contours.get(maxIdx));
        contours.delete();
        hierarchy.delete();
        
        // Extract just the digit region with small margin
        const margin = 3;
        const x = Math.max(0, rect.x - margin);
        const y = Math.max(0, rect.y - margin);
        const w = Math.min(cleaned.cols - x, rect.width + margin * 2);
        const h = Math.min(cleaned.rows - y, rect.height + margin * 2);
        
        const digitRegion = cleaned.roi(new cv.Rect(x, y, w, h));
        cleaned.delete();
        
        // Prepare image for OCR - black text on white background
        const forOCR = new cv.Mat();
        cv.bitwise_not(digitRegion, forOCR);
        digitRegion.delete();
        
        // Resize to a good size for OCR (Tesseract works best with ~28-32px digits)
        const targetSize = 48;
        const resized = new cv.Mat();
        cv.resize(forOCR, resized, new cv.Size(targetSize, targetSize), 0, 0, cv.INTER_CUBIC);
        forOCR.delete();
        
        // Add generous white padding (Tesseract needs context around the digit)
        const padded = new cv.Mat();
        cv.copyMakeBorder(resized, padded, 20, 20, 20, 20, cv.BORDER_CONSTANT, new cv.Scalar(255, 255, 255, 255));
        resized.delete();
        
        // Convert to canvas for Tesseract
        const canvas = document.createElement('canvas');
        canvas.width = padded.cols;
        canvas.height = padded.rows;
        cv.imshow(canvas, padded);
        padded.delete();
        
        // Use Tesseract to recognize the digit if available
        if (tesseractReady && tesseractWorker) {
            try {
                const result = await tesseractWorker.recognize(canvas);
                const text = (result.data.text || '').trim();

                // Extract first clear digit found (1–9)
                const match = text.match(/[1-9]/);
                if (match) {
                    const digit = parseInt(match[0], 10);
                    console.log('OCR recognized:', digit);
                    return digit;
                }

                // If OCR ran but didn't see a clear digit, treat cell as empty
                console.log('Tesseract returned no clear digit for this cell:', text);
                return 0;
            } catch (ocrError) {
                console.error('Tesseract recognize error:', ocrError);
                // If OCR failed completely, treat as empty cell
                return 0;
            }
        }

        // If Tesseract is not ready at all, treat cell as empty.
        console.log('Tesseract not ready when recognizing digit – returning empty.');
        return 0;
        
    } catch (error) {
        console.error('OCR error for cell:', error);
        return 0;
    }
}

/**
 * Fallback digit recognition using comprehensive structural analysis
 */
function recognizeDigitFallback(cellMat) {
    const thresh = new cv.Mat();
    cv.threshold(cellMat, thresh, 0, 255, cv.THRESH_BINARY_INV + cv.THRESH_OTSU);
    
    const nonZero = cv.countNonZero(thresh);
    const totalPixels = thresh.rows * thresh.cols;
    const fillRatio = nonZero / totalPixels;
    
    if (fillRatio < 0.02) {
        thresh.delete();
        return 0;
    }
    
    // Get features for digit classification
    const features = extractDigitFeatures(thresh);
    thresh.delete();
    
    return classifyDigitByFeatures(features);
}

/**
 * Extract structural features from a binary digit image
 */
function extractDigitFeatures(mat) {
    const h = mat.rows;
    const w = mat.cols;
    
    // Count holes using contour hierarchy
    let holes = 0;
    const inverted = new cv.Mat();
    cv.bitwise_not(mat, inverted);
    const contours = new cv.MatVector();
    const hierarchy = new cv.Mat();
    cv.findContours(inverted, contours, hierarchy, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);
    
    for (let i = 0; i < contours.size(); i++) {
        // Check if this contour has a parent (it's a hole)
        if (hierarchy.intPtr(0, i)[3] >= 0) {
            const area = cv.contourArea(contours.get(i));
            if (area > h * w * 0.02) holes++;
        }
    }
    inverted.delete();
    contours.delete();
    hierarchy.delete();
    
    // Divide into regions and count pixels
    const midY = Math.floor(h / 2);
    const midX = Math.floor(w / 2);
    const third = Math.floor(h / 3);
    
    let topLeft = 0, topRight = 0, botLeft = 0, botRight = 0;
    let topRow = 0, midRow = 0, botRow = 0;
    let leftCol = 0, midCol = 0, rightCol = 0;
    let topThird = 0, midThird = 0, botThird = 0;
    let total = 0;
    
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (mat.ucharPtr(y, x)[0] > 128) {
                total++;
                
                // Quadrants
                if (y < midY && x < midX) topLeft++;
                else if (y < midY && x >= midX) topRight++;
                else if (y >= midY && x < midX) botLeft++;
                else botRight++;
                
                // Horizontal thirds
                if (y < third) topThird++;
                else if (y < third * 2) midThird++;
                else botThird++;
                
                // Vertical regions
                if (x < w * 0.35) leftCol++;
                else if (x < w * 0.65) midCol++;
                else rightCol++;
            }
        }
    }
    
    if (total === 0) total = 1;
    
    // Calculate bounding box for aspect ratio
    let minX = w, maxX = 0, minY = h, maxY = 0;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (mat.ucharPtr(y, x)[0] > 128) {
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
                minY = Math.min(minY, y);
                maxY = Math.max(maxY, y);
            }
        }
    }
    
    const bboxW = maxX - minX + 1;
    const bboxH = maxY - minY + 1;
    const aspectRatio = bboxW / Math.max(bboxH, 1);
    
    return {
        holes,
        topHeavy: (topLeft + topRight) / total,
        botHeavy: (botLeft + botRight) / total,
        leftHeavy: leftCol / total,
        rightHeavy: rightCol / total,
        topThird: topThird / total,
        midThird: midThird / total,
        botThird: botThird / total,
        aspectRatio,
        fillRatio: total / (w * h),
        narrow: aspectRatio < 0.4
    };
}

/**
 * Classify digit based on extracted features
 */
function classifyDigitByFeatures(f) {
    // 8: Two holes
    if (f.holes >= 2) return 8;
    
    // Digits with one hole: 0, 4, 6, 9
    if (f.holes === 1) {
        // 0: Centered hole, symmetric
        if (Math.abs(f.topHeavy - f.botHeavy) < 0.15) return 0;
        // 9: Hole in top, heavier on top
        if (f.topHeavy > f.botHeavy + 0.1) return 9;
        // 6: Hole in bottom, heavier on bottom
        if (f.botHeavy > f.topHeavy + 0.1) return 6;
        // 4: Actually has a triangular hole, often skinnier
        if (f.aspectRatio < 0.6) return 4;
        return 0;
    }
    
    // No holes: 1, 2, 3, 5, 7
    
    // 1: Very narrow
    if (f.narrow || f.aspectRatio < 0.35) return 1;
    
    // 7: Lots of pixels in top third, very few in bottom
    if (f.topThird > 0.45 && f.botThird < 0.35) return 7;
    
    // 2: Heavy on top-left, bottom-right diagonal
    if (f.topHeavy > 0.4 && f.rightHeavy < 0.4 && f.botThird > f.topThird * 0.7) return 2;
    
    // 3: Heavy on right side, moderate fill
    if (f.rightHeavy > 0.45) return 3;
    
    // 5: Heavy on left-top, right-bottom
    if (f.leftHeavy > 0.4 && f.topThird > 0.3) return 5;
    
    // Default based on distribution
    if (f.midThird > 0.35) return 3;
    if (f.topHeavy > 0.55) return 7;
    
    return 5; // Default fallback
}

/**
 * Recognize a single digit from a cell image
 */
async function recognizeDigit(cellMat) {
    try {
        // Threshold the cell
        const thresh = new cv.Mat();
        cv.adaptiveThreshold(cellMat, thresh, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, 11, 2);

        // Count non-zero pixels to check if cell has content
        const nonZero = cv.countNonZero(thresh);
        const totalPixels = thresh.rows * thresh.cols;
        const fillRatio = nonZero / totalPixels;

        // If cell is mostly empty, return 0
        if (fillRatio < 0.02 || fillRatio > 0.9) {
            thresh.delete();
            return 0;
        }

        // Find contours to get digit bounding box
        const contours = new cv.MatVector();
        const hierarchy = new cv.Mat();
        cv.findContours(thresh, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

        if (contours.size() === 0) {
            thresh.delete();
            contours.delete();
            hierarchy.delete();
            return 0;
        }

        // Get the largest contour
        let maxArea = 0;
        let maxIdx = 0;
        for (let i = 0; i < contours.size(); i++) {
            const area = cv.contourArea(contours.get(i));
            if (area > maxArea) {
                maxArea = area;
                maxIdx = i;
            }
        }

        // If too small, it's noise
        if (maxArea < 30) {
            thresh.delete();
            contours.delete();
            hierarchy.delete();
            return 0;
        }

        const rect = cv.boundingRect(contours.get(maxIdx));

        // Prepare 28x28 image for recognition (MNIST format)
        const prepared = prepareDigitImage(thresh, rect);
        
        // Use TensorFlow for prediction if available, otherwise use feature-based
        let digit;
        if (digitModel && typeof tf !== 'undefined') {
            digit = await predictWithTF(prepared);
        } else {
            digit = predictWithFeatures(prepared, rect);
        }

        // Cleanup
        thresh.delete();
        contours.delete();
        hierarchy.delete();
        prepared.delete();

        return digit;
    } catch (error) {
        console.error('recognizeDigit error:', error);
        return 0;
    }
}

/**
 * Prepare digit image in MNIST format (28x28, centered)
 */
function prepareDigitImage(thresh, rect) {
    // Extract digit region
    const digitROI = thresh.roi(rect);
    
    // Calculate scaling to fit in 20x20 box
    const scale = Math.min(20 / rect.width, 20 / rect.height);
    const newW = Math.round(rect.width * scale);
    const newH = Math.round(rect.height * scale);
    
    // Resize digit
    const scaled = new cv.Mat();
    cv.resize(digitROI, scaled, new cv.Size(newW, newH), 0, 0, cv.INTER_AREA);
    
    // Create 28x28 image and center the digit
    const result = cv.Mat.zeros(28, 28, cv.CV_8UC1);
    const offsetX = Math.floor((28 - newW) / 2);
    const offsetY = Math.floor((28 - newH) / 2);
    
    // Copy scaled digit to center
    for (let y = 0; y < newH && y + offsetY < 28; y++) {
        for (let x = 0; x < newW && x + offsetX < 28; x++) {
            const val = scaled.ucharPtr(y, x)[0];
            if (offsetY + y >= 0 && offsetX + x >= 0) {
                result.ucharPtr(offsetY + y, offsetX + x)[0] = val;
            }
        }
    }
    
    digitROI.delete();
    scaled.delete();
    
    return result;
}

/**
 * Predict digit using TensorFlow model
 */
async function predictWithTF(mat) {
    try {
        // Convert to tensor
        const data = new Float32Array(28 * 28);
        for (let y = 0; y < 28; y++) {
            for (let x = 0; x < 28; x++) {
                data[y * 28 + x] = mat.ucharPtr(y, x)[0] / 255.0;
            }
        }
        
        const tensor = tf.tensor4d(data, [1, 28, 28, 1]);
        const prediction = digitModel.predict(tensor);
        const probabilities = await prediction.data();
        
        // Find the digit with highest probability (skip 0 for empty)
        let maxProb = 0;
        let maxDigit = 0;
        for (let i = 1; i <= 9; i++) {
            if (probabilities[i] > maxProb) {
                maxProb = probabilities[i];
                maxDigit = i;
            }
        }
        
        tensor.dispose();
        prediction.dispose();
        
        // If probability is low, use feature-based as fallback
        if (maxProb < 0.3) {
            return predictWithFeatures(mat, null);
        }
        
        return maxDigit;
    } catch (error) {
        console.error('TF prediction error:', error);
        return predictWithFeatures(mat, null);
    }
}

/**
 * Predict digit using structural analysis
 */
function predictWithFeatures(mat, rect) {
    const width = mat.cols;
    const height = mat.rows;
    
    // 1. Count holes (enclosed regions) - KEY feature
    const numHoles = countHoles(mat);
    
    // 2. Calculate horizontal and vertical projections
    const hProj = new Array(height).fill(0);  // horizontal projection
    const vProj = new Array(width).fill(0);   // vertical projection
    let totalPixels = 0;
    let sumX = 0, sumY = 0;
    
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (mat.ucharPtr(y, x)[0] > 128) {
                hProj[y]++;
                vProj[x]++;
                totalPixels++;
                sumX += x;
                sumY += y;
            }
        }
    }
    
    if (totalPixels < 15) return 0;
    
    // 3. Calculate centroid
    const centroidX = sumX / totalPixels;
    const centroidY = sumY / totalPixels;
    const relCentroidX = centroidX / width;   // 0 to 1
    const relCentroidY = centroidY / height;  // 0 to 1
    
    // 4. Calculate aspect ratio
    let minX = width, maxX = 0, minY = height, maxY = 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (mat.ucharPtr(y, x)[0] > 128) {
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
                minY = Math.min(minY, y);
                maxY = Math.max(maxY, y);
            }
        }
    }
    const actualWidth = maxX - minX + 1;
    const actualHeight = maxY - minY + 1;
    const aspectRatio = actualWidth / actualHeight;
    
    // 5. Analyze projection profiles
    const topThird = hProj.slice(0, Math.floor(height/3)).reduce((a,b) => a+b, 0);
    const midThird = hProj.slice(Math.floor(height/3), Math.floor(2*height/3)).reduce((a,b) => a+b, 0);
    const botThird = hProj.slice(Math.floor(2*height/3)).reduce((a,b) => a+b, 0);
    
    const leftThird = vProj.slice(0, Math.floor(width/3)).reduce((a,b) => a+b, 0);
    const centerThird = vProj.slice(Math.floor(width/3), Math.floor(2*width/3)).reduce((a,b) => a+b, 0);
    const rightThird = vProj.slice(Math.floor(2*width/3)).reduce((a,b) => a+b, 0);
    
    // Normalize
    const topRatio = topThird / totalPixels;
    const midRatio = midThird / totalPixels;
    const botRatio = botThird / totalPixels;
    const leftRatio = leftThird / totalPixels;
    const centerRatio = centerThird / totalPixels;
    const rightRatio = rightThird / totalPixels;
    
    // 6. Check for horizontal crossings at different heights
    const topCrossings = countCrossings(mat, Math.floor(height * 0.2));
    const midCrossings = countCrossings(mat, Math.floor(height * 0.5));
    const botCrossings = countCrossings(mat, Math.floor(height * 0.8));
    
    // === CLASSIFICATION LOGIC ===
    
    // DIGIT 1: Very narrow, single vertical stroke
    if (aspectRatio < 0.4 || (aspectRatio < 0.5 && midCrossings === 1 && centerRatio > 0.4)) {
        return 1;
    }
    
    // DIGIT 0: Has one hole, roughly oval/round
    if (numHoles === 1 && aspectRatio > 0.5 && aspectRatio < 0.85 && 
        Math.abs(topRatio - botRatio) < 0.15) {
        return 0;
    }
    
    // DIGIT 8: Has two holes
    if (numHoles >= 2) {
        return 8;
    }
    
    // DIGIT 4: One hole in upper portion, open bottom, strong middle crossing
    if (numHoles === 1 && midRatio > 0.35 && botCrossings === 1) {
        return 4;
    }
    
    // DIGIT 6: One hole, bottom heavy, hole in bottom half
    if (numHoles === 1 && botRatio > topRatio * 1.2 && relCentroidY > 0.52) {
        return 6;
    }
    
    // DIGIT 9: One hole, top heavy, hole in top half
    if (numHoles === 1 && topRatio > botRatio * 1.2 && relCentroidY < 0.48) {
        return 9;
    }
    
    // DIGIT 7: Top heavy, no holes, descending stroke
    if (numHoles === 0 && topRatio > 0.45 && botRatio < 0.3 && leftRatio < rightRatio) {
        return 7;
    }
    
    // DIGIT 3: Right-heavy, curves on right side
    if (numHoles === 0 && rightRatio > leftRatio * 1.4 && midCrossings >= 1) {
        return 3;
    }
    
    // DIGIT 2: Top-right to bottom-left diagonal pattern
    if (numHoles === 0 && topCrossings <= 2 && botCrossings >= 2) {
        const topLeftPixels = countQuadrant(mat, 0, 0);
        const topRightPixels = countQuadrant(mat, 0, 1);
        const botLeftPixels = countQuadrant(mat, 1, 0);
        const botRightPixels = countQuadrant(mat, 1, 1);
        
        if (topRightPixels > topLeftPixels && botLeftPixels > botRightPixels * 0.8) {
            return 2;
        }
    }
    
    // DIGIT 5: Top-left heavy, bottom-right heavy (S-curve reversed)
    if (numHoles === 0) {
        const topLeftPixels = countQuadrant(mat, 0, 0);
        const topRightPixels = countQuadrant(mat, 0, 1);
        const botLeftPixels = countQuadrant(mat, 1, 0);
        const botRightPixels = countQuadrant(mat, 1, 1);
        
        if (topLeftPixels > topRightPixels * 1.2 && botRightPixels > botLeftPixels) {
            return 5;
        }
    }
    
    // Fallback: Use scoring based on features
    const scores = calculateStructuralScores(
        numHoles, aspectRatio, topRatio, midRatio, botRatio, 
        leftRatio, centerRatio, rightRatio, relCentroidX, relCentroidY,
        topCrossings, midCrossings, botCrossings
    );
    
    let maxScore = 0;
    let bestDigit = 1;
    for (let d = 1; d <= 9; d++) {
        if (scores[d] > maxScore) {
            maxScore = scores[d];
            bestDigit = d;
        }
    }
    
    return bestDigit;
}

/**
 * Count holes (enclosed white regions) in the digit
 */
function countHoles(mat) {
    // Invert the image (holes become white regions)
    const inverted = new cv.Mat();
    cv.bitwise_not(mat, inverted);
    
    // Find contours with hierarchy
    const contours = new cv.MatVector();
    const hierarchy = new cv.Mat();
    cv.findContours(inverted, contours, hierarchy, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);
    
    // Count internal contours (holes)
    let holes = 0;
    for (let i = 0; i < contours.size(); i++) {
        // hierarchy[i][3] is parent index, if it's >= 0, this contour has a parent (it's a hole)
        const parentIdx = hierarchy.intPtr(0, i)[3];
        if (parentIdx >= 0) {
            const area = cv.contourArea(contours.get(i));
            // Only count significant holes
            if (area > 20) {
                holes++;
            }
        }
    }
    
    inverted.delete();
    contours.delete();
    hierarchy.delete();
    
    return holes;
}

/**
 * Count horizontal crossings at a specific y-coordinate
 */
function countCrossings(mat, y) {
    if (y < 0 || y >= mat.rows) return 0;
    
    let crossings = 0;
    let inStroke = false;
    
    for (let x = 0; x < mat.cols; x++) {
        const pixel = mat.ucharPtr(y, x)[0] > 128;
        if (pixel && !inStroke) {
            crossings++;
            inStroke = true;
        } else if (!pixel && inStroke) {
            inStroke = false;
        }
    }
    
    return crossings;
}

/**
 * Count pixels in a quadrant (0,0=top-left, 0,1=top-right, 1,0=bot-left, 1,1=bot-right)
 */
function countQuadrant(mat, row, col) {
    const startY = row === 0 ? 0 : Math.floor(mat.rows / 2);
    const endY = row === 0 ? Math.floor(mat.rows / 2) : mat.rows;
    const startX = col === 0 ? 0 : Math.floor(mat.cols / 2);
    const endX = col === 0 ? Math.floor(mat.cols / 2) : mat.cols;
    
    let count = 0;
    for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
            if (mat.ucharPtr(y, x)[0] > 128) count++;
        }
    }
    return count;
}

/**
 * Calculate scores for each digit based on structural features
 */
function calculateStructuralScores(holes, ar, top, mid, bot, left, center, right, cx, cy, tc, mc, bc) {
    const scores = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    
    // 0: One hole, balanced
    scores[0] = (holes === 1 ? 0.5 : 0) + (Math.abs(top - bot) < 0.1 ? 0.3 : 0) + (ar > 0.6 ? 0.2 : 0);
    
    // 1: Narrow
    scores[1] = (ar < 0.4 ? 0.7 : (ar < 0.5 ? 0.4 : 0)) + (mc === 1 ? 0.3 : 0);
    
    // 2: No holes, diagonal
    scores[2] = (holes === 0 ? 0.3 : 0) + (bot > 0.35 ? 0.3 : 0) + (bc >= 2 ? 0.2 : 0);
    
    // 3: No holes, right heavy
    scores[3] = (holes === 0 ? 0.3 : 0) + (right > left ? 0.4 : 0) + (mc >= 1 ? 0.2 : 0);
    
    // 4: One hole upper, open bottom
    scores[4] = (holes === 1 ? 0.3 : 0) + (mid > 0.33 ? 0.3 : 0) + (bc === 1 ? 0.3 : 0);
    
    // 5: No holes, S-reverse pattern
    scores[5] = (holes === 0 ? 0.3 : 0) + (left > right * 0.9 ? 0.2 : 0) + (top > 0.3 ? 0.2 : 0);
    
    // 6: One hole, bottom heavy
    scores[6] = (holes === 1 ? 0.4 : 0) + (bot > top ? 0.3 : 0) + (cy > 0.5 ? 0.2 : 0);
    
    // 7: No holes, top heavy
    scores[7] = (holes === 0 ? 0.3 : 0) + (top > 0.45 ? 0.4 : 0) + (bot < 0.3 ? 0.2 : 0);
    
    // 8: Two holes
    scores[8] = (holes >= 2 ? 0.8 : 0) + (Math.abs(top - bot) < 0.12 ? 0.2 : 0);
    
    // 9: One hole, top heavy
    scores[9] = (holes === 1 ? 0.4 : 0) + (top > bot ? 0.3 : 0) + (cy < 0.5 ? 0.2 : 0);
    
    return scores;
}

/**
 * DEPRECATED: Old feature analysis - kept for reference
 */
function analyzeDigitFeaturesOld(mat, rect) {
    const width = mat.cols;
    const height = mat.rows;
    const aspectRatio = rect.width / rect.height;
    
    // Divide into regions and count pixels
    const regions = {
        topLeft: 0, topCenter: 0, topRight: 0,
        midLeft: 0, midCenter: 0, midRight: 0,
        botLeft: 0, botCenter: 0, botRight: 0,
        total: 0
    };
    
    const h3 = Math.floor(height / 3);
    const w3 = Math.floor(width / 3);
    
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (mat.ucharPtr(y, x)[0] > 128) {
                regions.total++;
                
                // Vertical position
                let vPos = y < h3 ? 'top' : (y < h3 * 2 ? 'mid' : 'bot');
                // Horizontal position  
                let hPos = x < w3 ? 'Left' : (x < w3 * 2 ? 'Center' : 'Right');
                
                regions[vPos + hPos]++;
            }
        }
    }
    
    if (regions.total < 30) return 0;
    
    const t = regions.total;
    
    // Calculate ratios
    const topRow = (regions.topLeft + regions.topCenter + regions.topRight) / t;
    const midRow = (regions.midLeft + regions.midCenter + regions.midRight) / t;
    const botRow = (regions.botLeft + regions.botCenter + regions.botRight) / t;
    const leftCol = (regions.topLeft + regions.midLeft + regions.botLeft) / t;
    const rightCol = (regions.topRight + regions.midRight + regions.botRight) / t;
    const centerCol = (regions.topCenter + regions.midCenter + regions.botCenter) / t;
    
    // Check for holes (enclosed areas) - important for 0, 4, 6, 8, 9
    const hasTopHole = regions.topCenter < regions.topLeft * 0.3 && regions.topCenter < regions.topRight * 0.3;
    const hasBotHole = regions.botCenter < regions.botLeft * 0.3 && regions.botCenter < regions.botRight * 0.3;
    const hasMidHole = regions.midCenter < (regions.midLeft + regions.midRight) * 0.2;
    
    // Digit classification based on features
    
    // 1: Very narrow, vertical line
    if (aspectRatio < 0.4 && centerCol > 0.6) {
        return 1;
    }
    
    // 1: Also check if mostly right side (slanted 1)
    if (aspectRatio < 0.5 && rightCol > 0.55 && leftCol < 0.25) {
        return 1;
    }
    
    // 7: Heavy top, light bottom, no left-bottom
    if (topRow > 0.45 && botRow < 0.35 && regions.botLeft < t * 0.05) {
        return 7;
    }
    
    // 4: Strong middle horizontal, right vertical
    if (midRow > 0.35 && rightCol > 0.35 && regions.botLeft < t * 0.1) {
        return 4;
    }
    
    // 2: Top-right heavy, bottom-left heavy, diagonal
    if (regions.topRight > regions.topLeft && regions.botLeft > regions.botRight && midRow > 0.25) {
        return 2;
    }
    
    // 3: Right side heavy throughout
    if (rightCol > 0.42 && leftCol < 0.35 && Math.abs(topRow - botRow) < 0.15) {
        return 3;
    }
    
    // 5: Top-left heavy, bottom-right heavy
    if (regions.topLeft > regions.topRight * 1.2 && regions.botRight > regions.botLeft) {
        return 5;
    }
    
    // 6: Bottom heavy with left side presence
    if (botRow > 0.4 && leftCol > 0.3 && regions.topRight < t * 0.1) {
        return 6;
    }
    
    // 9: Top heavy with right side presence  
    if (topRow > 0.4 && rightCol > 0.3 && regions.botLeft < t * 0.1) {
        return 9;
    }
    
    // 0: Balanced with empty center (oval shape)
    if (Math.abs(topRow - botRow) < 0.12 && Math.abs(leftCol - rightCol) < 0.15 && hasMidHole) {
        return 0;
    }
    
    // 8: Balanced vertically with two loops
    if (Math.abs(topRow - botRow) < 0.15 && centerCol > 0.25 && !hasMidHole) {
        return 8;
    }
    
    // Additional checks
    // If top heavy -> likely 7 or 9
    if (topRow > 0.45) {
        return rightCol > leftCol ? 9 : 7;
    }
    
    // If bottom heavy -> likely 6
    if (botRow > 0.45) {
        return 6;
    }
    
    // If right heavy -> likely 3
    if (rightCol > 0.45) {
        return 3;
    }
    
    // If left heavy -> likely 5 or 6
    if (leftCol > 0.45) {
        return topRow > botRow ? 5 : 6;
    }
    
    // Default - analyze pixel density pattern
    const scores = calculateDigitScores(regions, aspectRatio);
    return scores.indexOf(Math.max(...scores));
}

/**
 * Calculate scores for each digit based on features
 */
function calculateDigitScores(r, aspectRatio) {
    const t = r.total || 1;
    const scores = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // 0-9
    
    // Normalize regions
    const tl = r.topLeft / t, tc = r.topCenter / t, tr = r.topRight / t;
    const ml = r.midLeft / t, mc = r.midCenter / t, mr = r.midRight / t;
    const bl = r.botLeft / t, bc = r.botCenter / t, br = r.botRight / t;
    
    // 0: Oval - balanced, hollow center
    scores[0] = (1 - Math.abs(tl + tr - bl - br)) * 0.5 + (mc < 0.1 ? 0.5 : 0);
    
    // 1: Narrow vertical
    scores[1] = (aspectRatio < 0.4 ? 0.7 : 0) + (tc + mc + bc > 0.6 ? 0.3 : 0);
    
    // 2: S-curve
    scores[2] = (tr > tl ? 0.3 : 0) + (bl > br ? 0.3 : 0) + (mc > 0.1 ? 0.2 : 0);
    
    // 3: Right side heavy
    scores[3] = (tr + mr + br > tl + ml + bl ? 0.5 : 0) + (mc > 0.05 ? 0.2 : 0);
    
    // 4: Angular, strong middle
    scores[4] = (ml + mc + mr > 0.35 ? 0.4 : 0) + (br > bl ? 0.3 : 0);
    
    // 5: Reverse S
    scores[5] = (tl > tr ? 0.3 : 0) + (br > bl ? 0.3 : 0) + (mc > 0.1 ? 0.2 : 0);
    
    // 6: Bottom loop
    scores[6] = (bl + bc + br > tl + tc + tr ? 0.4 : 0) + (ml > mr ? 0.2 : 0);
    
    // 7: Top heavy, diagonal
    scores[7] = (tl + tc + tr > 0.45 ? 0.5 : 0) + (bl < 0.05 ? 0.3 : 0);
    
    // 8: Double loop
    scores[8] = (Math.abs(tl + tr - bl - br) < 0.1 ? 0.4 : 0) + (mc > 0.1 ? 0.3 : 0);
    
    // 9: Top loop
    scores[9] = (tl + tc + tr > bl + bc + br ? 0.4 : 0) + (mr > ml ? 0.2 : 0);
    
    return scores;
}

/**
 * Clear uploaded image
 */
function clearImage() {
    document.getElementById('image-preview-container').classList.add('hidden');
    document.getElementById('upload-area').classList.remove('hidden');
    document.getElementById('image-input').value = '';
}

// ==========================================
// SOLVER GRID OPERATIONS
// ==========================================

/**
 * Apply grid data to solver grid
 */
function applySolverGrid(grid) {
    const cells = document.querySelectorAll('#solver-grid .sudoku-cell');

    for (let i = 0; i < 81; i++) {
        const row = Math.floor(i / 9);
        const col = i % 9;
        const value = grid[row][col];
        const input = cells[i].querySelector('input');

        state.solverGrid[row][col] = value;
        state.solverOriginal[row][col] = value !== 0;
        input.value = value || '';
        updateCellClasses(cells[i], 'solver');
    }
}

/**
 * Clear solver grid
 */
function clearSolverGrid() {
    state.solverGrid = Array(9).fill().map(() => Array(9).fill(0));
    state.solverOriginal = Array(9).fill().map(() => Array(9).fill(false));
    state.solverSolution = null;
    state.solvingSteps = [];
    state.currentStep = 0;

    if (state.autoPlayInterval) {
        clearInterval(state.autoPlayInterval);
        state.autoPlayInterval = null;
    }

    const cells = document.querySelectorAll('#solver-grid .sudoku-cell');
    cells.forEach(cell => {
        const input = cell.querySelector('input');
        input.value = '';
        cell.className = 'sudoku-cell';
    });

    document.getElementById('step-controls').classList.add('hidden');
    hideMessage();
}

/**
 * Update cell visual classes based on state
 */
function updateCellClasses(cell, mode) {
    const row = parseInt(cell.dataset.row);
    const col = parseInt(cell.dataset.col);

    cell.classList.remove('original', 'solved', 'error', 'hint', 'current-step');

    if (mode === 'solver') {
        if (state.solverOriginal[row][col]) {
            cell.classList.add('original');
        }
    }
}

// ==========================================
// SUDOKU VALIDATION
// ==========================================

/**
 * Check if a value is valid at position
 */
function isValid(grid, row, col, num) {
    // Check row
    for (let x = 0; x < 9; x++) {
        if (grid[row][x] === num) return false;
    }

    // Check column
    for (let x = 0; x < 9; x++) {
        if (grid[x][col] === num) return false;
    }

    // Check 3x3 box
    const startRow = row - row % 3;
    const startCol = col - col % 3;
    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            if (grid[startRow + i][startCol + j] === num) return false;
        }
    }

    return true;
}

/**
 * Validate entire Sudoku grid
 */
function validateGrid(grid) {
    // Check for duplicates in rows
    for (let row = 0; row < 9; row++) {
        const seen = new Set();
        for (let col = 0; col < 9; col++) {
            const num = grid[row][col];
            if (num !== 0) {
                if (seen.has(num)) return false;
                seen.add(num);
            }
        }
    }

    // Check for duplicates in columns
    for (let col = 0; col < 9; col++) {
        const seen = new Set();
        for (let row = 0; row < 9; row++) {
            const num = grid[row][col];
            if (num !== 0) {
                if (seen.has(num)) return false;
                seen.add(num);
            }
        }
    }

    // Check for duplicates in 3x3 boxes
    for (let boxRow = 0; boxRow < 3; boxRow++) {
        for (let boxCol = 0; boxCol < 3; boxCol++) {
            const seen = new Set();
            for (let i = 0; i < 3; i++) {
                for (let j = 0; j < 3; j++) {
                    const num = grid[boxRow * 3 + i][boxCol * 3 + j];
                    if (num !== 0) {
                        if (seen.has(num)) return false;
                        seen.add(num);
                    }
                }
            }
        }
    }

    return true;
}

// ==========================================
// SUDOKU SOLVER (BACKTRACKING)
// ==========================================

/**
 * Solve Sudoku using backtracking algorithm
 */
function solveSudoku(grid, recordSteps = false) {
    const steps = [];

    function solve(g) {
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col++) {
                if (g[row][col] === 0) {
                    for (let num = 1; num <= 9; num++) {
                        if (isValid(g, row, col, num)) {
                            g[row][col] = num;

                            if (recordSteps) {
                                steps.push({
                                    row,
                                    col,
                                    value: num,
                                    grid: g.map(r => [...r])
                                });
                            }

                            if (solve(g)) {
                                return true;
                            }

                            g[row][col] = 0;

                            if (recordSteps) {
                                steps.push({
                                    row,
                                    col,
                                    value: 0,
                                    grid: g.map(r => [...r]),
                                    backtrack: true
                                });
                            }
                        }
                    }
                    return false;
                }
            }
        }
        return true;
    }

    const gridCopy = grid.map(row => [...row]);
    const solved = solve(gridCopy);

    return {
        solved,
        solution: gridCopy,
        steps
    };
}

/**
 * Solve instantly and display result
 */
function solveInstantly() {
    hideMessage();

    // Validate grid first
    if (!validateGrid(state.solverGrid)) {
        showMessage('Invalid puzzle! Check for duplicate numbers.', 'error');
        return;
    }

    // Check if grid is empty
    const hasNumbers = state.solverGrid.some(row => row.some(cell => cell !== 0));
    if (!hasNumbers) {
        showMessage('Please enter a puzzle first.', 'info');
        return;
    }

    const result = solveSudoku(state.solverGrid);

    if (result.solved) {
        state.solverSolution = result.solution;
        displaySolution(result.solution);
        showMessage('Puzzle solved successfully!', 'success');
    } else {
        showMessage('This puzzle has no solution.', 'error');
    }
}

/**
 * Display solution in grid
 */
function displaySolution(solution) {
    const cells = document.querySelectorAll('#solver-grid .sudoku-cell');

    for (let i = 0; i < 81; i++) {
        const row = Math.floor(i / 9);
        const col = i % 9;
        const input = cells[i].querySelector('input');
        const value = solution[row][col];

        input.value = value;
        cells[i].classList.remove('current-step');

        if (!state.solverOriginal[row][col]) {
            cells[i].classList.add('solved');
        }
    }
}

/**
 * Solve step-by-step with visualization
 */
function solveStepByStep() {
    hideMessage();

    if (!validateGrid(state.solverGrid)) {
        showMessage('Invalid puzzle! Check for duplicate numbers.', 'error');
        return;
    }

    const hasNumbers = state.solverGrid.some(row => row.some(cell => cell !== 0));
    if (!hasNumbers) {
        showMessage('Please enter a puzzle first.', 'info');
        return;
    }

    const result = solveSudoku(state.solverGrid, true);

    if (result.solved) {
        state.solvingSteps = result.steps;
        state.currentStep = 0;
        document.getElementById('step-controls').classList.remove('hidden');
        updateStepDisplay();
        showMessage('Use controls to navigate through solving steps.', 'info');
    } else {
        showMessage('This puzzle has no solution.', 'error');
    }
}

/**
 * Show previous solving step
 */
function previousStep() {
    if (state.currentStep > 0) {
        state.currentStep--;
        updateStepDisplay();
    }
}

/**
 * Show next solving step
 */
function nextStep() {
    if (state.currentStep < state.solvingSteps.length - 1) {
        state.currentStep++;
        updateStepDisplay();
    }
}

/**
 * Auto-play solving steps
 */
function autoPlay() {
    if (state.autoPlayInterval) {
        clearInterval(state.autoPlayInterval);
        state.autoPlayInterval = null;
        return;
    }

    state.autoPlayInterval = setInterval(() => {
        if (state.currentStep < state.solvingSteps.length - 1) {
            state.currentStep++;
            updateStepDisplay();
        } else {
            clearInterval(state.autoPlayInterval);
            state.autoPlayInterval = null;
        }
    }, 100);
}

/**
 * Update grid display for current step
 */
function updateStepDisplay() {
    const step = state.solvingSteps[state.currentStep];
    const cells = document.querySelectorAll('#solver-grid .sudoku-cell');

    // Update counter
    document.getElementById('step-counter').textContent =
        `Step ${state.currentStep + 1} / ${state.solvingSteps.length}`;

    // Update grid
    for (let i = 0; i < 81; i++) {
        const row = Math.floor(i / 9);
        const col = i % 9;
        const input = cells[i].querySelector('input');
        const value = step.grid[row][col];

        input.value = value || '';
        cells[i].classList.remove('current-step', 'solved');

        if (!state.solverOriginal[row][col] && value !== 0) {
            cells[i].classList.add('solved');
        }
    }

    // Highlight current cell
    const currentCell = cells[step.row * 9 + step.col];
    currentCell.classList.add('current-step');
}

/**
 * Get a hint for solver - finds logically deducible cell
 */
function getHint() {
    hideMessage();

    if (!validateGrid(state.solverGrid)) {
        showMessage('Invalid puzzle! Check for duplicate numbers.', 'error');
        return;
    }

    // Try to find a cell that can be logically deduced
    const hint = findLogicalHint(state.solverGrid);
    
    if (!hint) {
        // No logical hint found, check if puzzle is complete or unsolvable
        const hasEmpty = state.solverGrid.some(row => row.some(cell => cell === 0));
        if (!hasEmpty) {
            showMessage('Puzzle is already complete!', 'info');
            return;
        }
        
        // Fall back to solving if no logical hint found
        const result = solveSudoku(state.solverGrid);
        if (!result.solved) {
            showMessage('This puzzle has no solution.', 'error');
            return;
        }
        
        // Find first empty and use solution
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col++) {
                if (state.solverGrid[row][col] === 0) {
                    fillHintCell(row, col, result.solution[row][col], 'Advanced technique needed');
                    return;
                }
            }
        }
        return;
    }

    fillHintCell(hint.row, hint.col, hint.value, hint.reason);
}

/**
 * Find a cell that can be logically deduced (Naked Single or Hidden Single)
 */
function findLogicalHint(grid) {
    // First try: Naked Singles (cell with only one possible value)
    for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
            if (grid[row][col] === 0) {
                const possible = getPossibleValues(grid, row, col);
                if (possible.length === 1) {
                    return {
                        row,
                        col,
                        value: possible[0],
                        reason: `Only ${possible[0]} can go here`
                    };
                }
            }
        }
    }

    // Second try: Hidden Singles in rows
    for (let row = 0; row < 9; row++) {
        for (let num = 1; num <= 9; num++) {
            if (isNumberInRow(grid, row, num)) continue;
            
            let possibleCols = [];
            for (let col = 0; col < 9; col++) {
                if (grid[row][col] === 0 && canPlace(grid, row, col, num)) {
                    possibleCols.push(col);
                }
            }
            
            if (possibleCols.length === 1) {
                return {
                    row,
                    col: possibleCols[0],
                    value: num,
                    reason: `${num} can only go here in row ${row + 1}`
                };
            }
        }
    }

    // Third try: Hidden Singles in columns
    for (let col = 0; col < 9; col++) {
        for (let num = 1; num <= 9; num++) {
            if (isNumberInCol(grid, col, num)) continue;
            
            let possibleRows = [];
            for (let row = 0; row < 9; row++) {
                if (grid[row][col] === 0 && canPlace(grid, row, col, num)) {
                    possibleRows.push(row);
                }
            }
            
            if (possibleRows.length === 1) {
                return {
                    row: possibleRows[0],
                    col,
                    value: num,
                    reason: `${num} can only go here in column ${col + 1}`
                };
            }
        }
    }

    // Fourth try: Hidden Singles in 3x3 boxes
    for (let boxRow = 0; boxRow < 3; boxRow++) {
        for (let boxCol = 0; boxCol < 3; boxCol++) {
            for (let num = 1; num <= 9; num++) {
                if (isNumberInBox(grid, boxRow * 3, boxCol * 3, num)) continue;
                
                let possibleCells = [];
                for (let i = 0; i < 3; i++) {
                    for (let j = 0; j < 3; j++) {
                        const row = boxRow * 3 + i;
                        const col = boxCol * 3 + j;
                        if (grid[row][col] === 0 && canPlace(grid, row, col, num)) {
                            possibleCells.push({ row, col });
                        }
                    }
                }
                
                if (possibleCells.length === 1) {
                    return {
                        row: possibleCells[0].row,
                        col: possibleCells[0].col,
                        value: num,
                        reason: `${num} can only go here in this box`
                    };
                }
            }
        }
    }

    return null; // No logical hint found
}

/**
 * Get all possible values for a cell
 */
function getPossibleValues(grid, row, col) {
    const possible = [];
    for (let num = 1; num <= 9; num++) {
        if (canPlace(grid, row, col, num)) {
            possible.push(num);
        }
    }
    return possible;
}

/**
 * Check if a number can be placed at position
 */
function canPlace(grid, row, col, num) {
    return !isNumberInRow(grid, row, num) &&
           !isNumberInCol(grid, col, num) &&
           !isNumberInBox(grid, row - row % 3, col - col % 3, num);
}

function isNumberInRow(grid, row, num) {
    return grid[row].includes(num);
}

function isNumberInCol(grid, col, num) {
    for (let row = 0; row < 9; row++) {
        if (grid[row][col] === num) return true;
    }
    return false;
}

function isNumberInBox(grid, startRow, startCol, num) {
    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            if (grid[startRow + i][startCol + j] === num) return true;
        }
    }
    return false;
}

/**
 * Fill a hint cell with animation
 */
function fillHintCell(row, col, value, reason) {
    state.solverGrid[row][col] = value;
    const cells = document.querySelectorAll('#solver-grid .sudoku-cell');
    const cell = cells[row * 9 + col];
    const input = cell.querySelector('input');
    input.value = value;
    cell.classList.add('hint');

    showMessage(`Hint: Cell (${row + 1}, ${col + 1}) = ${value}. ${reason}`, 'success');
}

// ==========================================
// MESSAGE DISPLAY
// ==========================================

/**
 * Show message to user
 */
function showMessage(text, type) {
    const messageEl = document.getElementById('solver-message');
    messageEl.textContent = text;
    messageEl.className = `message ${type}`;
    messageEl.classList.remove('hidden');
}

/**
 * Hide message
 */
function hideMessage() {
    document.getElementById('solver-message').classList.add('hidden');
}

// ==========================================
// CELL HIGHLIGHTING
// ==========================================

/**
 * Highlight cells related to selected position
 */
function highlightRelatedCells(row, col, gridId) {
    const cells = document.querySelectorAll(`#${gridId} .sudoku-cell`);

    cells.forEach((cell, index) => {
        const cellRow = Math.floor(index / 9);
        const cellCol = index % 9;
        const boxRow = Math.floor(row / 3);
        const boxCol = Math.floor(col / 3);
        const cellBoxRow = Math.floor(cellRow / 3);
        const cellBoxCol = Math.floor(cellCol / 3);

        if (cellRow === row || cellCol === col ||
            (cellBoxRow === boxRow && cellBoxCol === boxCol)) {
            cell.classList.add('highlighted');
        }
    });
}

/**
 * Clear all highlights
 */
function clearHighlights(gridId) {
    document.querySelectorAll(`#${gridId} .sudoku-cell`).forEach(cell => {
        cell.classList.remove('highlighted');
    });
}

// ==========================================
// GAME MODE - PUZZLE GENERATION
// ==========================================

/**
 * Generate a valid Sudoku puzzle with unique solution
 */
function generatePuzzle(difficulty) {
    // First, generate a complete valid solution
    const solution = generateSolution();

    // Cells to keep based on difficulty (not remove)
    const cellsToKeep = {
        easy: 45,    // 45 given, 36 empty
        medium: 35,  // 35 given, 46 empty  
        hard: 25     // 25 given, 56 empty
    };

    const puzzle = solution.map(row => [...row]);
    const target = 81 - cellsToKeep[difficulty];
    
    // Create list of all cell positions and shuffle
    const positions = [];
    for (let i = 0; i < 81; i++) {
        positions.push({ row: Math.floor(i / 9), col: i % 9 });
    }
    shuffleArray(positions);

    let removed = 0;
    
    for (const pos of positions) {
        if (removed >= target) break;
        
        const { row, col } = pos;
        const temp = puzzle[row][col];
        
        if (temp === 0) continue;
        
        puzzle[row][col] = 0;

        // Check if puzzle still has unique solution
        if (hasUniqueSolution(puzzle)) {
            removed++;
        } else {
            // Restore the value - removing it creates multiple solutions
            puzzle[row][col] = temp;
        }
    }

    return { puzzle, solution };
}

/**
 * Check if puzzle has exactly one solution
 */
function hasUniqueSolution(puzzle) {
    const grid = puzzle.map(row => [...row]);
    let solutionCount = 0;
    
    function countSolutions(g) {
        if (solutionCount > 1) return; // Early exit if multiple found
        
        // Find first empty cell
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col++) {
                if (g[row][col] === 0) {
                    for (let num = 1; num <= 9; num++) {
                        if (isValid(g, row, col, num)) {
                            g[row][col] = num;
                            countSolutions(g);
                            g[row][col] = 0;
                            
                            if (solutionCount > 1) return;
                        }
                    }
                    return; // No valid number found for this cell
                }
            }
        }
        // No empty cells - found a solution
        solutionCount++;
    }
    
    countSolutions(grid);
    return solutionCount === 1;
}

/**
 * Generate a complete valid Sudoku solution
 */
function generateSolution() {
    const grid = Array(9).fill().map(() => Array(9).fill(0));

    function fillGrid(g) {
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col++) {
                if (g[row][col] === 0) {
                    const numbers = shuffleArray([1, 2, 3, 4, 5, 6, 7, 8, 9]);
                    for (const num of numbers) {
                        if (isValid(g, row, col, num)) {
                            g[row][col] = num;
                            if (fillGrid(g)) {
                                return true;
                            }
                            g[row][col] = 0;
                        }
                    }
                    return false;
                }
            }
        }
        return true;
    }

    fillGrid(grid);
    return grid;
}

/**
 * Shuffle array using Fisher-Yates algorithm
 */
function shuffleArray(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// ==========================================
// GAME MODE - GAMEPLAY
// ==========================================

/**
 * Start a new game
 */
function startGame(difficulty) {
    state.currentDifficulty = difficulty;
    state.mistakes = 0;
    state.elapsedTime = 0;
    state.gameActive = true;
    state.selectedCell = null;
    state.selectedNumber = null;

    // Generate puzzle
    const { puzzle, solution } = generatePuzzle(difficulty);
    state.gameGrid = puzzle.map(row => [...row]);
    state.gameSolution = solution;
    state.gameOriginal = puzzle.map(row => row.map(cell => cell !== 0));

    // Update UI
    document.getElementById('difficulty-selection').classList.add('hidden');
    document.getElementById('game-area').classList.remove('hidden');
    document.getElementById('current-difficulty').textContent =
        difficulty.charAt(0).toUpperCase() + difficulty.slice(1);

    renderGameGrid();
    updateMistakesDisplay();
    startTimer();
}

/**
 * Render game grid
 */
function renderGameGrid() {
    const cells = document.querySelectorAll('#game-grid .sudoku-cell');

    cells.forEach((cell, index) => {
        const row = Math.floor(index / 9);
        const col = index % 9;
        const value = state.gameGrid[row][col];
        const isOriginal = state.gameOriginal[row][col];

        cell.textContent = value || '';
        cell.className = 'sudoku-cell';

        if (isOriginal) {
            cell.classList.add('original');
        }
    });
}

/**
 * Handle game cell click
 */
function handleGameCellClick(row, col, cell) {
    if (!state.gameActive) return;

    // Clear previous selection
    document.querySelectorAll('#game-grid .sudoku-cell').forEach(c => {
        c.classList.remove('selected');
    });
    clearHighlights('game-grid');

    // If clicking an original cell, just highlight
    if (state.gameOriginal[row][col]) {
        highlightRelatedCells(row, col, 'game-grid');
        state.selectedCell = null;
        return;
    }

    // Select this cell
    cell.classList.add('selected');
    state.selectedCell = { row, col, element: cell };
    highlightRelatedCells(row, col, 'game-grid');

    // If a number is already selected, place it
    if (state.selectedNumber) {
        placeNumber(row, col, state.selectedNumber);
    }
}

/**
 * Select a number from keypad
 */
function selectNumber(num) {
    if (!state.gameActive) return;

    // Update keypad selection
    document.querySelectorAll('.key-btn').forEach(btn => {
        btn.classList.remove('selected');
    });
    document.querySelectorAll('.key-btn')[num - 1].classList.add('selected');

    state.selectedNumber = num;

    // If a cell is selected, place the number
    if (state.selectedCell) {
        placeNumber(state.selectedCell.row, state.selectedCell.col, num);
    }
}

/**
 * Place a number in a cell
 */
function placeNumber(row, col, num) {
    if (state.gameOriginal[row][col]) return;

    const cells = document.querySelectorAll('#game-grid .sudoku-cell');
    const cell = cells[row * 9 + col];
    const correctValue = state.gameSolution[row][col];

    state.gameGrid[row][col] = num;
    cell.textContent = num;
    cell.classList.remove('error', 'hint');

    if (num !== correctValue) {
        // Wrong answer
        state.mistakes++;
        cell.classList.add('error');
        updateMistakesDisplay();

        if (state.mistakes >= state.maxMistakes) {
            endGame(false);
        }
    } else {
        // Correct answer
        cell.classList.add('solved');
        checkGameComplete();
    }
}

/**
 * Clear selected cell
 */
function clearCell() {
    if (!state.selectedCell || !state.gameActive) return;

    const { row, col, element } = state.selectedCell;
    if (state.gameOriginal[row][col]) return;

    state.gameGrid[row][col] = 0;
    element.textContent = '';
    element.classList.remove('error', 'solved', 'hint');
}

/**
 * Get a hint in game mode - finds logically deducible cell
 */
function getGameHint() {
    if (!state.gameActive) return;

    // Build current grid state for logic analysis
    const currentGrid = state.gameGrid.map(row => [...row]);
    
    // Try to find a logically deducible cell
    const hint = findLogicalHint(currentGrid);
    
    let targetRow, targetCol, correctValue;
    
    if (hint) {
        // Found a logical hint
        targetRow = hint.row;
        targetCol = hint.col;
        correctValue = hint.value;
    } else {
        // No logical hint - find first empty/wrong cell
        let found = false;
        for (let row = 0; row < 9 && !found; row++) {
            for (let col = 0; col < 9 && !found; col++) {
                if (!state.gameOriginal[row][col] &&
                    state.gameGrid[row][col] !== state.gameSolution[row][col]) {
                    targetRow = row;
                    targetCol = col;
                    correctValue = state.gameSolution[row][col];
                    found = true;
                }
            }
        }
        
        if (!found) return; // Puzzle complete
    }

    // Apply the hint
    state.gameGrid[targetRow][targetCol] = correctValue;

    const cells = document.querySelectorAll('#game-grid .sudoku-cell');
    const cell = cells[targetRow * 9 + targetCol];
    cell.textContent = correctValue;
    cell.classList.remove('error');
    cell.classList.add('hint');

    // Using hint counts as half a mistake
    state.mistakes += 0.5;
    updateMistakesDisplay();

    checkGameComplete();
}

/**
 * Deselect all
 */
function deselectAll() {
    state.selectedCell = null;
    state.selectedNumber = null;

    document.querySelectorAll('#game-grid .sudoku-cell').forEach(c => {
        c.classList.remove('selected');
    });
    document.querySelectorAll('.key-btn').forEach(btn => {
        btn.classList.remove('selected');
    });
    clearHighlights('game-grid');
}

// ==========================================
// GAME TIMER
// ==========================================

/**
 * Start game timer
 */
function startTimer() {
    if (state.timerInterval) {
        clearInterval(state.timerInterval);
    }

    state.timerInterval = setInterval(() => {
        state.elapsedTime++;
        updateTimerDisplay();
    }, 1000);
}

/**
 * Stop game timer
 */
function stopTimer() {
    if (state.timerInterval) {
        clearInterval(state.timerInterval);
        state.timerInterval = null;
    }
}

/**
 * Update timer display
 */
function updateTimerDisplay() {
    const minutes = Math.floor(state.elapsedTime / 60);
    const seconds = state.elapsedTime % 60;
    document.getElementById('timer').textContent =
        `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Update mistakes display
 */
function updateMistakesDisplay() {
    document.getElementById('mistakes').textContent =
        `${Math.floor(state.mistakes)}/${state.maxMistakes}`;
}

// ==========================================
// GAME COMPLETION & SCORING
// ==========================================

/**
 * Check if game is complete
 */
function checkGameComplete() {
    for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
            if (state.gameGrid[row][col] !== state.gameSolution[row][col]) {
                return false;
            }
        }
    }
    endGame(true);
    return true;
}

/**
 * End the game
 */
function endGame(won) {
    state.gameActive = false;
    stopTimer();

    const modal = document.getElementById('game-complete-modal');
    const title = document.getElementById('modal-title');

    if (won) {
        title.textContent = '🎉 Congratulations!';
        const score = calculateScore();
        const rank = calculateRank(score);

        document.getElementById('final-time').textContent =
            document.getElementById('timer').textContent;
        document.getElementById('final-mistakes').textContent = state.mistakes;
        document.getElementById('final-score').textContent = score;
        document.getElementById('rank-badge').textContent = rank;
        document.getElementById('rank-badge').className = `rank-badge ${rank.toLowerCase()}`;

        saveScore(score);
    } else {
        title.textContent = '😔 Game Over';
        document.getElementById('final-time').textContent =
            document.getElementById('timer').textContent;
        document.getElementById('final-mistakes').textContent = state.mistakes;
        document.getElementById('final-score').textContent = '0';
        document.getElementById('rank-badge').textContent = 'Try Again';
        document.getElementById('rank-badge').className = 'rank-badge';
    }

    modal.classList.remove('hidden');
}

/**
 * Calculate score based on time, mistakes, and difficulty
 */
function calculateScore() {
    const difficultyMultiplier = {
        easy: 1,
        medium: 1.5,
        hard: 2
    };

    const baseScore = 10000;
    const timePenalty = state.elapsedTime * 2;
    const mistakePenalty = state.mistakes * 500;

    const score = Math.max(0, Math.floor(
        (baseScore - timePenalty - mistakePenalty) * difficultyMultiplier[state.currentDifficulty]
    ));

    return score;
}

/**
 * Calculate rank based on score
 */
function calculateRank(score) {
    if (score >= 15000) return 'Master';
    if (score >= 10000) return 'Expert';
    if (score >= 5000) return 'Pro';
    return 'Beginner';
}

/**
 * Save score to localStorage
 */
function saveScore(score) {
    const scores = JSON.parse(localStorage.getItem('sudoku-scores') || '{}');

    if (!scores[state.currentDifficulty] || score > scores[state.currentDifficulty].score) {
        scores[state.currentDifficulty] = {
            score,
            time: state.elapsedTime,
            mistakes: state.mistakes,
            date: new Date().toISOString()
        };
        localStorage.setItem('sudoku-scores', JSON.stringify(scores));
    }
}

/**
 * Load and display best scores
 */
function loadBestScores() {
    const scores = JSON.parse(localStorage.getItem('sudoku-scores') || '{}');
    const scoresList = document.getElementById('scores-list');

    if (Object.keys(scores).length === 0) {
        scoresList.innerHTML = '<p class="no-scores">No scores yet. Start playing!</p>';
        return;
    }

    scoresList.innerHTML = '';
    ['easy', 'medium', 'hard'].forEach(diff => {
        if (scores[diff]) {
            const item = document.createElement('div');
            item.className = 'score-item';
            const minutes = Math.floor(scores[diff].time / 60);
            const seconds = scores[diff].time % 60;
            item.innerHTML = `
                <span class="score-difficulty">${diff}</span>
                <span class="score-value">${scores[diff].score} pts | ${minutes}:${seconds.toString().padStart(2, '0')}</span>
            `;
            scoresList.appendChild(item);
        }
    });
}

// ==========================================
// GAME CONTROLS
// ==========================================

/**
 * Restart current game
 */
function restartGame() {
    state.mistakes = 0;
    state.elapsedTime = 0;
    state.selectedCell = null;
    state.selectedNumber = null;
    state.gameActive = true;

    // Reset grid to original puzzle
    state.gameGrid = state.gameOriginal.map((row, r) =>
        row.map((isOriginal, c) => isOriginal ? state.gameSolution[r][c] : 0)
    );

    renderGameGrid();
    updateMistakesDisplay();
    startTimer();

    deselectAll();
}

/**
 * Quit current game
 */
function quitGame() {
    stopTimer();
    state.gameActive = false;
    document.getElementById('game-area').classList.add('hidden');
    document.getElementById('difficulty-selection').classList.remove('hidden');
    loadBestScores();
}

/**
 * Play again after completion
 */
function playAgain() {
    document.getElementById('game-complete-modal').classList.add('hidden');
    startGame(state.currentDifficulty);
}

/**
 * Back to main menu after game
 */
function backToMenu() {
    document.getElementById('game-complete-modal').classList.add('hidden');
    quitGame();
}
