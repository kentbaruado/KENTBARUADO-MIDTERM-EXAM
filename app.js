const SUPABASE_URL = 'https://igmltwjfapfjwhwhsfep.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_tE0Tvt6lUzA5N6IkmTmOlg_c8mVvq9h';

const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let map;
let markers = {};
let selectedLat = null;
let selectedLng = null;
let editingEventId = null;
let deleteEventId = null;
let addModeActive = false;
let selectedImageBase64 = null;

const markerIcons = {
    concert: L.icon({
        iconUrl: 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40"><path fill="%237c3aed" d="M16 0C7.163 0 0 7.163 0 16c0 12 16 24 16 24s16-12 16-24c0-8.837-7.163-16-16-16z"/><circle cx="16" cy="16" r="8" fill="white"/><circle cx="16" cy="16" r="5" fill="%237c3aed"/></svg>`),
        iconSize: [32, 40],
        iconAnchor: [16, 40],
        popupAnchor: [0, -40]
    }),
    sports: L.icon({
        iconUrl: 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40"><path fill="%2316a34a" d="M16 0C7.163 0 0 7.163 0 16c0 12 16 24 16 24s16-12 16-24c0-8.837-7.163-16-16-16z"/><circle cx="16" cy="16" r="8" fill="white"/><circle cx="16" cy="16" r="5" fill="%2316a34a"/></svg>`),
        iconSize: [32, 40],
        iconAnchor: [16, 40],
        popupAnchor: [0, -40]
    }),
    festival: L.icon({
        iconUrl: 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40"><path fill="%23f59e0b" d="M16 0C7.163 0 0 7.163 0 16c0 12 16 24 16 24s16-12 16-24c0-8.837-7.163-16-16-16z"/><circle cx="16" cy="16" r="8" fill="white"/><circle cx="16" cy="16" r="5" fill="%23f59e0b"/></svg>`),
        iconSize: [32, 40],
        iconAnchor: [16, 40],
        popupAnchor: [0, -40]
    }),
    other: L.icon({
        iconUrl: 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40"><path fill="%2364748b" d="M16 0C7.163 0 0 7.163 0 16c0 12 16 24 16 24s16-12 16-24c0-8.837-7.163-16-16-16z"/><circle cx="16" cy="16" r="8" fill="white"/><circle cx="16" cy="16" r="5" fill="%2364748b"/></svg>`),
        iconSize: [32, 40],
        iconAnchor: [16, 40],
        popupAnchor: [0, -40]
    })
};

const defaultIcon = L.icon({
    iconUrl: 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40"><path fill="%232563eb" d="M16 0C7.163 0 0 7.163 0 16c0 12 16 24 16 24s16-12 16-24c0-8.837-7.163-16-16-16z"/><circle cx="16" cy="16" r="8" fill="white"/><circle cx="16" cy="16" r="5" fill="%232563eb"/></svg>`),
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -40]
});

function initMap() {
    map = L.map('map', {
        center: [8.227885, 124.240177],
        zoom: 14,
        zoomControl: false
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        maxZoom: 19
    }).addTo(map);

    map.on('click', (e) => {
        if (addModeActive) {
            selectedLat = e.latlng.lat;
            selectedLng = e.latlng.lng;
            addModeActive = false;
            document.getElementById('addEventBtn').classList.remove('active');
            document.getElementById('instructions').style.display = 'none';
            openAddModal();
        }
    });

    loadEvents();
}

async function loadEvents() {
    try {
        const { data, error } = await supabaseClient
            .from('locations')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;

        clearMarkers();
        renderEventList(data);
        data.forEach(event => addMarkerToMap(event));
        updateEventCount(data.length);
    } catch (error) {
        console.error('Error loading events:', error);
        showToast('Failed to load events', 'error');
    }
}

function clearMarkers() {
    Object.values(markers).forEach(marker => map.removeLayer(marker));
    markers = {};
}

function addMarkerToMap(event) {
    const icon = markerIcons[event.event_type] || defaultIcon;
    const eventId = String(event.id);
    
    const marker = L.marker([event.lat, event.lng], { icon })
        .addTo(map)
        .bindPopup(createPopupContent(event));
    
    marker._eventData = { ...event, id: eventId };

    markers[eventId] = marker;
}

function createPopupContent(event) {
    const typeClass = `type-${event.event_type}`;
    const typeLabels = { concert: 'CONCERT', sports: 'SPORTS', festival: 'FESTIVAL', other: 'OTHER' };
    const typeLabel = typeLabels[event.event_type] || 'OTHER';
    const formattedDate = event.event_date 
        ? new Date(event.event_date).toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric' 
          })
        : 'No date set';

    const imageHtml = event.image_url 
        ? `<img src="${event.image_url}" alt="${escapeHtml(event.name)}" class="popup-image" id="popup-img-${event.id}">`
        : '';

    const eventId = String(event.id);
    return `
        <div class="popup-content">
            ${imageHtml}
            <div class="popup-name">${escapeHtml(event.name)}</div>
            <span class="popup-type ${typeClass}">${typeLabel}</span>
            ${event.description ? `<div class="popup-description">${escapeHtml(event.description)}</div>` : ''}
            <div class="popup-date">${formattedDate}</div>
            <div class="popup-actions">
                <button class="btn btn-secondary btn-small" id="popup-edit-${eventId}">Edit</button>
                <button class="btn btn-danger btn-small" id="popup-delete-${eventId}">Delete</button>
            </div>
        </div>
    `;
}

function renderEventList(events) {
    const eventList = document.getElementById('eventList');
    const emptyState = document.getElementById('emptyState');
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const filterType = document.getElementById('filterType').value;

    let filteredEvents = events.filter(event => {
        const matchesSearch = event.name.toLowerCase().includes(searchTerm) ||
            (event.description && event.description.toLowerCase().includes(searchTerm));
        const matchesType = !filterType || event.event_type === filterType;
        return matchesSearch && matchesType;
    });

    if (filteredEvents.length === 0) {
        eventList.innerHTML = `
            <div class="empty-state">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                    <circle cx="12" cy="10" r="3"></circle>
                </svg>
                <p>No events found</p>
                <span>${events.length === 0 ? 'Click the map to add your first event!' : 'Try adjusting your search or filter'}</span>
            </div>
        `;
        return;
    }

    eventList.innerHTML = filteredEvents.map(evt => {
        const typeClass = `type-${evt.event_type}`;
        const formattedDate = evt.event_date 
            ? new Date(evt.event_date).toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short', 
                day: 'numeric' 
              })
            : '';
        const eventId = String(evt.id);
        const imageHtml = evt.image_url 
            ? `<img src="${evt.image_url}" alt="${escapeHtml(evt.name)}" class="event-item-image">`
            : `<div class="event-item-image event-item-placeholder"></div>`;

        return `
            <div class="event-item" data-id="${eventId}">
                ${imageHtml}
                <div class="event-item-content">
                    <div class="event-item-header">
                        <span class="event-item-name">${escapeHtml(evt.name)}</span>
                        <span class="event-item-type ${typeClass}">${evt.event_type}</span>
                    </div>
                    ${evt.description ? `<div class="event-item-description">${escapeHtml(evt.description)}</div>` : ''}
                    <div class="event-item-meta">
                        <span class="event-item-date">${formattedDate}</span>
                        <div class="event-item-actions">
                        <button class="edit-btn" data-id="${eventId}">Edit</button>
                        <button class="delete-btn" data-id="${eventId}">Delete</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    document.querySelectorAll('.event-item').forEach(item => {
        item.onclick = (e) => {
            if (!e.target.classList.contains('edit-btn') && !e.target.classList.contains('delete-btn')) {
                const eventId = item.dataset.id;
                const marker = markers[eventId];
                if (marker) {
                    map.closePopup();
                    map.setView([marker._eventData.lat, marker._eventData.lng], 16, { animate: true });
                    setTimeout(() => {
                        marker.openPopup();
                    }, 350);
                }
            }
        };
    });

    document.querySelectorAll('.event-item .edit-btn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const eventId = btn.dataset.id;
            const marker = markers[eventId];
            if (marker && marker._eventData) {
                openEditModal(marker._eventData);
            }
        };
    });

    document.querySelectorAll('.event-item .delete-btn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const eventId = btn.dataset.id;
            const marker = markers[eventId];
            if (marker && marker._eventData) {
                openDeleteModal(marker._eventData);
            }
        };
    });
}

function updateEventCount(count) {
    document.getElementById('eventCount').textContent = `${count} event${count !== 1 ? 's' : ''}`;
}

function openAddModal() {
    editingEventId = null;
    document.getElementById('modalTitle').textContent = 'Add Event';
    document.getElementById('eventForm').reset();
    document.getElementById('eventId').value = '';
    document.getElementById('coordLat').textContent = selectedLat.toFixed(6);
    document.getElementById('coordLng').textContent = selectedLng.toFixed(6);
    document.getElementById('eventModal').classList.add('active');
    document.getElementById('eventName').focus();
}

function openEditModal(event) {
    editingEventId = String(event.id);
    selectedImageBase64 = event.image_url || null;
    document.getElementById('modalTitle').textContent = 'Edit Event';
    document.getElementById('eventId').value = event.id;
    document.getElementById('eventName').value = event.name;
    document.getElementById('eventDescription').value = event.description || '';
    document.getElementById('eventType').value = event.event_type || 'other';
    document.getElementById('eventDate').value = event.event_date || '';
    document.getElementById('coordLat').textContent = event.lat.toFixed(6);
    document.getElementById('coordLng').textContent = event.lng.toFixed(6);
    
    if (event.image_url) {
        document.getElementById('imagePreview').innerHTML = `<img src="${event.image_url}" alt="Preview">`;
        document.getElementById('imagePreview').classList.add('visible');
        document.getElementById('imageLabel').textContent = 'Change Image';
    } else {
        document.getElementById('imagePreview').innerHTML = '';
        document.getElementById('imagePreview').classList.remove('visible');
        document.getElementById('imageLabel').textContent = 'Choose Image';
    }
    
    document.getElementById('eventModal').classList.add('active');
    document.getElementById('eventName').focus();

    const eventId = String(event.id);
    if (markers[eventId]) {
        markers[eventId].closePopup();
    }
}

function closeModal() {
    document.getElementById('eventModal').classList.remove('active');
    editingEventId = null;
    selectedLat = null;
    selectedLng = null;
    addModeActive = false;
    document.getElementById('addEventBtn').classList.remove('active');
    document.getElementById('instructions').style.display = 'none';
}

async function saveEvent(e) {
    e.preventDefault();

    const nameInput = document.getElementById('eventName');
    const name = nameInput.value.trim();
    
    if (name.length < 2) {
        nameInput.classList.add('error');
        return;
    }
    nameInput.classList.remove('error');

    const description = document.getElementById('eventDescription').value.trim();
    const eventType = document.getElementById('eventType').value;
    const eventDate = document.getElementById('eventDate').value;

    const eventData = {
        name,
        description: description || null,
        event_type: eventType,
        event_date: eventDate || null,
        image_url: selectedImageBase64
    };

    if (editingEventId) {
        if (!selectedImageBase64) {
            eventData.image_url = null;
        }
        try {
            const { error } = await supabaseClient
                .from('locations')
                .update(eventData)
                .eq('id', editingEventId);

            if (error) throw error;

            showToast('Event updated successfully', 'success');
            closeModal();
            resetImageUpload();
            loadEvents();
        } catch (error) {
            console.error('Error updating event:', error);
            showToast('Failed to update event', 'error');
        }
    } else {
        eventData.lat = selectedLat;
        eventData.lng = selectedLng;

        try {
            const { error } = await supabaseClient
                .from('locations')
                .insert([eventData]);

            if (error) throw error;

            showToast('Event added successfully', 'success');
            closeModal();
            resetImageUpload();
            loadEvents();
        } catch (error) {
            console.error('Error adding event:', error);
            showToast('Failed to add event', 'error');
        }
    }
}

function openDeleteModal(event) {
    deleteEventId = String(event.id);
    document.getElementById('deleteEventName').textContent = event.name;
    document.getElementById('deleteModal').classList.add('active');

    const eventId = String(event.id);
    if (markers[eventId]) {
        markers[eventId].closePopup();
    }
}

function closeDeleteModal() {
    document.getElementById('deleteModal').classList.remove('active');
    deleteEventId = null;
}

async function confirmDelete() {
    if (!deleteEventId) return;

    try {
        const { error } = await supabaseClient
            .from('locations')
            .delete()
            .eq('id', deleteEventId);

        if (error) throw error;

        showToast('Event deleted successfully', 'success');
        closeDeleteModal();
        loadEvents();
    } catch (error) {
        console.error('Error deleting event:', error);
        showToast('Failed to delete event', 'error');
    }
}

async function clearAllEvents() {
    if (!confirm('Are you sure you want to delete all events? This cannot be undone.')) {
        return;
    }

    try {
        const { error } = await supabaseClient
            .from('locations')
            .delete()
            .neq('id', 0);

        if (error) throw error;

        showToast('All events deleted', 'success');
        loadEvents();
    } catch (error) {
        console.error('Error clearing events:', error);
        showToast('Failed to clear events', 'error');
    }
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    
    toast.className = 'toast ' + type;
    toastMessage.textContent = message;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function handleImageSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        selectedImageBase64 = e.target.result;
        document.getElementById('imagePreview').innerHTML = `<img src="${selectedImageBase64}" alt="Preview">`;
        document.getElementById('imagePreview').classList.add('visible');
        document.getElementById('imageLabel').textContent = 'Change Image';
    };
    reader.readAsDataURL(file);
}

function resetImageUpload() {
    selectedImageBase64 = null;
    document.getElementById('eventImage').value = '';
    document.getElementById('imagePreview').innerHTML = '';
    document.getElementById('imagePreview').classList.remove('visible');
    document.getElementById('imageLabel').textContent = 'Choose Image';
}

document.getElementById('addEventBtn').addEventListener('click', () => {
    if (addModeActive) {
        addModeActive = false;
        document.getElementById('addEventBtn').classList.remove('active');
        document.getElementById('instructions').style.display = 'none';
    } else {
        addModeActive = true;
        document.getElementById('addEventBtn').classList.add('active');
        document.getElementById('instructions').style.display = 'block';
    }
});

document.getElementById('closeModal').addEventListener('click', closeModal);
document.getElementById('cancelBtn').addEventListener('click', () => {
    closeModal();
    resetImageUpload();
});
document.getElementById('eventForm').addEventListener('submit', saveEvent);
document.getElementById('eventImage').addEventListener('change', handleImageSelect);

document.getElementById('closeDeleteModal').addEventListener('click', closeDeleteModal);
document.getElementById('cancelDeleteBtn').addEventListener('click', closeDeleteModal);
document.getElementById('confirmDeleteBtn').addEventListener('click', confirmDelete);

document.getElementById('clearAllBtn').addEventListener('click', clearAllEvents);

document.getElementById('searchInput').addEventListener('input', () => {
    loadEvents();
});

document.getElementById('filterType').addEventListener('change', () => {
    loadEvents();
});

document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            closeModal();
            closeDeleteModal();
            closeImageModal();
        }
    });
});

function openImageModal(imageUrl) {
    document.getElementById('imageModalImg').src = imageUrl;
    document.getElementById('imageModal').classList.add('active');
}

function closeImageModal() {
    document.getElementById('imageModal').classList.remove('active');
}

document.getElementById('closeImageModal').addEventListener('click', closeImageModal);

document.getElementById('panelToggle').addEventListener('click', () => {
    document.getElementById('controlPanel').classList.add('closed');
    document.getElementById('panelShowBtn').classList.add('visible');
});

document.getElementById('panelShowBtn').addEventListener('click', () => {
    document.getElementById('controlPanel').classList.remove('closed');
    document.getElementById('panelShowBtn').classList.remove('visible');
});

document.addEventListener('DOMContentLoaded', initMap);

document.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[id^="popup-edit-"]');
    const deleteBtn = e.target.closest('[id^="popup-delete-"]');
    const popupImg = e.target.closest('.popup-image');
    
    if (editBtn) {
        const eventId = editBtn.id.replace('popup-edit-', '');
        const marker = markers[eventId];
        if (marker && marker._eventData) {
            openEditModal(marker._eventData);
        }
    }
    
    if (deleteBtn) {
        const eventId = deleteBtn.id.replace('popup-delete-', '');
        const marker = markers[eventId];
        if (marker && marker._eventData) {
            openDeleteModal(marker._eventData);
        }
    }
    
    if (popupImg) {
        openImageModal(popupImg.src);
    }
});
