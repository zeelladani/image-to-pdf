// Initialize jsPDF
const { jsPDF } = window.jspdf;

// DOM Elements
const dropArea = document.getElementById('drop-area');
const fileInput = document.getElementById('file-input');
const imagesList = document.getElementById('images-list');
const actionsContainer = document.getElementById('actions-container');
const generatePdfBtn = document.getElementById('generate-pdf-btn');
const resetBtn = document.getElementById('reset-btn');
const pdfPreview = document.getElementById('pdf-preview');
const customPdfName = document.getElementById('custom-pdf-name');
const pdfSize = document.getElementById('pdf-size');
const viewPdfBtn = document.getElementById('view-pdf-btn');
const downloadPdfBtn = document.getElementById('download-pdf-btn');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const noImagesMessage = document.querySelector('.no-images-message');

// State
let uploadedImages = [];
let generatedPdfBlob = null;
let generatedPdfFilename = '';

// Supported image formats
const supportedFormats = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

// Initialize the app
function init() {
    // Update file input accept attribute to only allow supported formats
    fileInput.setAttribute('accept', supportedFormats.join(','));
    
    // Load saved theme
    loadTheme();
    
    // Load saved images from localStorage
    loadImagesFromStorage();
    
    // Initialize Sortable.js for drag and drop reordering
    initSortable();
    
    // Event listeners
    setupEventListeners();
}

// Theme Management
function loadTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
    } else {
        // Default to dark theme
        document.body.classList.add('dark-theme');
        // Save preference if not already saved
        if (!savedTheme) {
            localStorage.setItem('theme', 'dark');
        }
    }
}

function toggleTheme() {
    document.body.classList.toggle('dark-theme');
    const isDark = document.body.classList.contains('dark-theme');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

// Initialize Sortable.js
function initSortable() {
    new Sortable(imagesList, {
        animation: 300,
        ghostClass: 'sortable-ghost',
        chosenClass: 'sortable-chosen',
        dragClass: 'sortable-drag',
        easing: "cubic-bezier(0.2, 0, 0.2, 1)",
        onEnd: function() {
            // Update the order of images in the array
            const imageItems = Array.from(imagesList.querySelectorAll('.image-item'));
            const newOrder = imageItems.map(item => item.dataset.id);
            
            // Reorder the uploadedImages array
            uploadedImages = newOrder.map(id => 
                uploadedImages.find(img => img.id === id)
            );
            
            // Save to localStorage
            saveImagesToStorage();
        }
    });
}

// Event Listeners
function setupEventListeners() {
    // Theme toggle
    themeToggleBtn.addEventListener('click', toggleTheme);
    
    // File input change
    fileInput.addEventListener('change', handleFileSelect);
    
    // Drag and drop events
    dropArea.addEventListener('dragover', handleDragOver);
    dropArea.addEventListener('dragleave', handleDragLeave);
    dropArea.addEventListener('drop', handleDrop);
    
    // Fix for file input - use a separate click handler on the upload button
    const uploadBtn = document.querySelector('.upload-btn');
    uploadBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fileInput.click();
    });
    
    // Prevent the drop area click from triggering multiple file dialogs
    dropArea.addEventListener('click', (e) => {
        // Only open file dialog if the click is directly on the drop area
        // and not on the upload button (which has its own handler)
        if (e.target === dropArea || 
            (e.target.tagName !== 'LABEL' && !e.target.closest('.upload-btn'))) {
            fileInput.click();
        }
    });
    
    // Button actions
    generatePdfBtn.addEventListener('click', generatePDF);
    resetBtn.addEventListener('click', resetApp);
    viewPdfBtn.addEventListener('click', viewPDF);
    downloadPdfBtn.addEventListener('click', downloadPDF);
    
    // Custom PDF Name Input
    customPdfName.addEventListener('input', function() {
        if (this.value.trim() !== '') {
            generatedPdfFilename = this.value.trim() + '.pdf';
        } else {
            // If empty, set back to default generated name
            setDefaultPdfFilename();
        }
    });
}

// Set default PDF filename
function setDefaultPdfFilename() {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = now.toLocaleString('en-US', { month: 'short' });
    const year = now.getFullYear();
    generatedPdfFilename = `PDF_${day} ${month} ${year}.pdf`;
    
    // Update the input with the default name (without .pdf extension)
    customPdfName.value = generatedPdfFilename.replace('.pdf', '');
}

// Drag and Drop Handlers
function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    dropArea.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    dropArea.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    dropArea.classList.remove('drag-over');
    
    const files = e.dataTransfer.files;
    processFiles(files);
}

// File Selection Handler
function handleFileSelect(e) {
    const files = e.target.files;
    processFiles(files);
    
    // Reset the file input to allow selecting the same file again
    fileInput.value = '';
}

// Check if file type is supported
function isFileTypeSupported(fileType) {
    // Handle the case where file.type might be 'image/jpg' or 'image/jpeg'
    if (fileType === 'image/jpg') fileType = 'image/jpeg';
    
    return supportedFormats.includes(fileType);
}

// Process uploaded files
function processFiles(files) {
    if (!files || files.length === 0) return;
    
    let unsupportedCount = 0;
    
    Array.from(files).forEach(file => {
        // Check if it's a supported image format
        if (!isFileTypeSupported(file.type)) {
            unsupportedCount++;
            return;
        }
        
        // Check for duplicates (by name and size)
        const isDuplicate = uploadedImages.some(img => 
            img.name === file.name && img.size === file.size
        );
        
        if (isDuplicate) {
            alert(`File "${file.name}" is already added.`);
            return;
        }
        
        // Create a unique ID for the image
        const imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        
        // Read the file
        const reader = new FileReader();
        reader.onload = function(e) {
            const imageData = {
                id: imageId,
                name: file.name,
                size: file.size,
                type: file.type,
                dataUrl: e.target.result
            };
            
            // Add to array
            uploadedImages.push(imageData);
            
            // Update UI
            renderImagesList();
            
            // Save to localStorage
            saveImagesToStorage();
        };
        
        reader.readAsDataURL(file);
    });
    
    // Show alert if any unsupported files were dropped
    if (unsupportedCount > 0) {
        alert(`${unsupportedCount} file(s) were not added because they are not supported formats. Only JPG, PNG, and WEBP are supported.`);
    }
}

// Render the images list
function renderImagesList() {
    // Clear the list except for the no images message
    const items = imagesList.querySelectorAll('.image-item');
    items.forEach(item => item.remove());
    
    // Show/hide no images message
    if (uploadedImages.length === 0) {
        noImagesMessage.style.display = 'block';
        actionsContainer.classList.remove('visible');
        pdfPreview.classList.remove('visible');
    } else {
        noImagesMessage.style.display = 'none';
        actionsContainer.classList.add('visible');
        
        // Add each image to the list
        uploadedImages.forEach((img, index) => {
            const imageItem = document.createElement('div');
            imageItem.className = 'image-item';
            imageItem.dataset.id = img.id;
            imageItem.style.animationDelay = `${index * 0.05}s`;
            
            imageItem.innerHTML = `
                <img src="${img.dataUrl}" alt="${img.name}">
                <div class="image-info">${img.name}</div>
                <button class="delete-btn" data-id="${img.id}">
                    <span class="material-icons">delete</span>
                </button>
            `;
            
            imagesList.appendChild(imageItem);
            
            // Add delete event listener
            const deleteBtn = imageItem.querySelector('.delete-btn');
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteImage(img.id);
            });
        });
    }
}

// Delete an image
function deleteImage(id) {
    // Find the element to remove
    const imageItem = imagesList.querySelector(`.image-item[data-id="${id}"]`);
    
    // Add fade out animation
    if (imageItem) {
        imageItem.style.opacity = '0';
        imageItem.style.transform = 'scale(0.8)';
        
        // Wait for animation to complete
        setTimeout(() => {
            // Update the array
            uploadedImages = uploadedImages.filter(img => img.id !== id);
            renderImagesList();
            saveImagesToStorage();
        }, 300);
    } else {
        // If element not found, just update the array
        uploadedImages = uploadedImages.filter(img => img.id !== id);
        renderImagesList();
        saveImagesToStorage();
    }
}

// Generate PDF
async function generatePDF() {
    if (uploadedImages.length === 0) return;
    
    // Create a new PDF document
    const pdf = new jsPDF();
    
    // Create a loading indicator
    const loadingIndicator = document.createElement('div');
    loadingIndicator.className = 'loading-indicator';
    loadingIndicator.textContent = 'Generating PDF...';
    document.body.appendChild(loadingIndicator);
    
    try {
        // Process each image
        for (let i = 0; i < uploadedImages.length; i++) {
            const img = uploadedImages[i];
            
            // Add a new page for each image except the first one
            if (i > 0) {
                pdf.addPage();
            }
            
            // Compress the image using canvas
            const compressedDataUrl = await compressImage(img.dataUrl, 0.5);
            
            // Calculate dimensions to fit the image on the page
            const imgProps = pdf.getImageProperties(compressedDataUrl);
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            
            // Calculate the dimensions to maintain aspect ratio
            let imgWidth = pdfWidth;
            let imgHeight = (imgProps.height * pdfWidth) / imgProps.width;
            
            // If the height exceeds the page, scale it down
            if (imgHeight > pdfHeight) {
                imgHeight = pdfHeight;
                imgWidth = (imgProps.width * pdfHeight) / imgProps.height;
            }
            
            // Calculate position to center the image
            const x = (pdfWidth - imgWidth) / 2;
            const y = (pdfHeight - imgHeight) / 2;
            
            // Add the image to the PDF
            pdf.addImage(compressedDataUrl, 'JPEG', x, y, imgWidth, imgHeight);
        }
        
        // Set default filename
        setDefaultPdfFilename();
        
        // Generate PDF blob
        generatedPdfBlob = pdf.output('blob');
        
        // Calculate file size
        const fileSizeInKB = Math.round(generatedPdfBlob.size / 1024);
        const fileSizeText = fileSizeInKB >= 1024 
            ? `${(fileSizeInKB / 1024).toFixed(2)} MB` 
            : `${fileSizeInKB} KB`;
        
        // Update PDF preview
        pdfSize.textContent = fileSizeText;
        pdfPreview.classList.add('visible');
        
        // Scroll to the PDF preview
        pdfPreview.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error('Error generating PDF:', error);
        alert('Error generating PDF. Please try again.');
    } finally {
        // Remove loading indicator
        document.body.removeChild(loadingIndicator);
    }
}

// Compress image using canvas
function compressImage(dataUrl, quality = 0.5) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            canvas.width = img.width;
            canvas.height = img.height;
            
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            
            // Convert to JPEG with compression
            const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
            resolve(compressedDataUrl);
        };
        img.src = dataUrl;
    });
}

// View PDF
function viewPDF() {
    if (!generatedPdfBlob) return;
    
    const pdfUrl = URL.createObjectURL(generatedPdfBlob);
    window.open(pdfUrl, '_blank');
}

// Download PDF
function downloadPDF() {
    if (!generatedPdfBlob) return;
    
    // Make sure we have a filename (either custom or default)
    if (!generatedPdfFilename) {
        setDefaultPdfFilename();
    }
    
    const pdfUrl = URL.createObjectURL(generatedPdfBlob);
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = generatedPdfFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// Reset the app
function resetApp() {
    if (uploadedImages.length > 0) {
        if (confirm('Are you sure you want to reset? All uploaded images will be removed.')) {
            uploadedImages = [];
            renderImagesList();
            pdfPreview.classList.remove('visible');
            generatedPdfBlob = null;
            generatedPdfFilename = '';
            customPdfName.value = '';
            localStorage.removeItem('uploadedImages');
        }
    }
}

// Save images to localStorage with smart chunking to avoid quota issues
function saveImagesToStorage() {
    // Only save if we have images
    if (uploadedImages.length === 0) {
        localStorage.removeItem('uploadedImages');
        localStorage.removeItem('imageChunks');
        return;
    }
    
    try {
        // First try to save everything in one go
        localStorage.setItem('uploadedImages', JSON.stringify(uploadedImages));
        // If successful, remove any chunks that might exist
        localStorage.removeItem('imageChunks');
    } catch (e) {
        // If localStorage is full, don't show any error message
        // Just silently keep the images in memory without persisting
        console.log("Images will be kept in memory but not persisted to localStorage");
        
        // Clean up any partial data
        localStorage.removeItem('uploadedImages');
        localStorage.removeItem('imageChunks');
    }
}

// Load images from localStorage
function loadImagesFromStorage() {
    try {
        const savedImages = localStorage.getItem('uploadedImages');
        if (savedImages) {
            uploadedImages = JSON.parse(savedImages);
            renderImagesList();
        }
    } catch (e) {
        console.error('Error loading saved images:', e);
        // Silently fail and start with empty state
        uploadedImages = [];
    }
}

// Initialize the app when the DOM is loaded
document.addEventListener('DOMContentLoaded', init);