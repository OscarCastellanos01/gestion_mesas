document.addEventListener('DOMContentLoaded', () => {
    // --- VARIABLES GLOBALES ---
    let activeElement = null;
    let isDragging = false;
    let isRotating = false;
    let initialMouseX, initialMouseY, initialElementX, initialElementY;

    // --- REFERENCIAS AL DOM ---
    const venueContainer = document.getElementById('venue-container');
    const venueSelect = document.getElementById('venue-select');
    // Formulario de Lugares
    const createVenueBtn = document.getElementById('create-venue');
    const venueEditActions = document.getElementById('venue-edit-actions');
    const updateVenueBtn = document.getElementById('update-venue');
    const deleteVenueBtn = document.getElementById('delete-venue');
    // Formulario de Mesas
    const createTableBtn = document.getElementById('create-table');
    const tableEditActions = document.getElementById('table-edit-actions');
    const updateTableBtn = document.getElementById('update-table');
    const deleteTableBtn = document.getElementById('delete-table');

    // --- LÓGICA DE ESTADO Y PERSISTENCIA (localStorage) ---
    function saveState() {
        const venues = Array.from(venueContainer.querySelectorAll('.venue')).map(venueEl => ({
            id: venueEl.id,
            name: venueEl.dataset.name,
            width: parseFloat(venueEl.dataset.width),
            height: parseFloat(venueEl.dataset.height),
            left: venueEl.style.left,
            top: venueEl.style.top,
            tables: Array.from(venueEl.querySelectorAll('.table')).map(tableEl => ({
                id: tableEl.id,
                name: tableEl.querySelector('.table-name').textContent,
                width: parseFloat(tableEl.dataset.width),
                height: parseFloat(tableEl.dataset.height),
                left: tableEl.style.left,
                top: tableEl.style.top,
                rotation: tableEl.dataset.rotation || '0'
            }))
        }));
        localStorage.setItem('restaurantLayout', JSON.stringify({ venues }));
    }

    function loadState() {
        const state = JSON.parse(localStorage.getItem('restaurantLayout'));
        if (!state || !state.venues) return;
        state.venues.forEach(venueData => {
            const venueEl = renderVenue(venueData.name, venueData.width, venueData.height, venueData.left, venueData.top, venueData.id);
            venueData.tables.forEach(tableData => {
                renderTable(venueEl, tableData.name, tableData.width, tableData.height, tableData.left, tableData.top, tableData.rotation, tableData.id);
            });
        });
    }

    // --- LÓGICA DE RENDERIZADO Y UI ---
    function showFeedback(message, isSuccess = true) {
        const feedbackEl = document.createElement('div');
        feedbackEl.className = 'feedback-message';
        feedbackEl.textContent = message;
        feedbackEl.style.backgroundColor = isSuccess ? 'var(--success-color)' : 'var(--error-color)';
        document.body.appendChild(feedbackEl);
        requestAnimationFrame(() => feedbackEl.classList.add('show'));
        setTimeout(() => {
            feedbackEl.classList.remove('show');
            setTimeout(() => feedbackEl.remove(), 500);
        }, 3000);
    }

    function updateVenueSelector() {
        const venues = venueContainer.querySelectorAll('.venue');
        const selectedValue = venueSelect.value;
        venueSelect.innerHTML = '';
        venues.forEach(venue => {
            const option = document.createElement('option');
            option.value = venue.id;
            option.textContent = venue.dataset.name;
            venueSelect.appendChild(option);
        });
        if (selectedValue) venueSelect.value = selectedValue;
    }

    function renderVenue(name, width, height, left = '10px', top = '10px', id = 'venue-' + Date.now()) {
        const scale = 25;
        const venueEl = document.createElement('div');
        venueEl.id = id;
        venueEl.className = 'venue';
        venueEl.style.width = `${width * scale}px`;
        venueEl.style.height = `${height * scale}px`;
        venueEl.style.left = left;
        venueEl.style.top = top;
        venueEl.dataset.name = name;
        venueEl.dataset.width = width;
        venueEl.dataset.height = height;
        venueEl.innerHTML = `<div class="venue-name-display">${name} (${width}m x ${height}m)</div>`;
        venueContainer.appendChild(venueEl);
        venueEl.addEventListener('mousedown', onDragStart);
        updateVenueSelector();
        return venueEl;
    }

    function renderTable(venueEl, name, width, height, left = '10px', top = '10px', rotation = '0', id = 'table-' + Date.now()) {
        if (!venueEl) return;
        const scale = 25;
        const table = document.createElement('div');
        table.id = id;
        table.className = 'table';
        table.style.width = `${width * scale}px`;
        table.style.height = `${height * scale}px`;
        table.style.left = left;
        table.style.top = top;
        table.style.transform = `rotate(${rotation}deg)`;
        table.dataset.width = width;
        table.dataset.height = height;
        table.dataset.rotation = rotation;
        table.innerHTML = `<span class="table-name">${name}</span><div class="rotate-handle"></div>`;
        venueEl.appendChild(table);
        table.addEventListener('mousedown', onDragStart);
        table.querySelector('.rotate-handle').addEventListener('mousedown', onRotateStart);
    }

    // --- MANEJO DE ESTADO DE FORMULARIOS ---
    function setVenueFormState(isEditMode) {
        createVenueBtn.style.display = isEditMode ? 'none' : 'block';
        venueEditActions.style.display = isEditMode ? 'flex' : 'none';
    }

    function setTableFormState(isEditMode) {
        createTableBtn.style.display = isEditMode ? 'none' : 'block';
        tableEditActions.style.display = isEditMode ? 'flex' : 'none';
    }

    function clearInputs(formType) {
        if (formType === 'venue' || !formType) {
            document.getElementById('venue-name').value = '';
            document.getElementById('venue-width').value = '';
            document.getElementById('venue-height').value = '';
        }
        if (formType === 'table' || !formType) {
            document.getElementById('table-name').value = '';
            document.getElementById('table-width').value = '';
            document.getElementById('table-height').value = '';
        }
    }

    // --- LÓGICA DE EVENTOS DE ACCIÓN ---
    createVenueBtn.addEventListener('click', () => {
        const name = document.getElementById('venue-name').value || 'Lugar';
        const width = parseFloat(document.getElementById('venue-width').value);
        const height = parseFloat(document.getElementById('venue-height').value);
        if (isNaN(width) || isNaN(height) || width <= 0 || height <= 0) {
            showFeedback('Ancho y alto de lugar inválidos.', false);
            return;
        }
        const newVenue = renderVenue(name, width, height);
        venueSelect.value = newVenue.id;
        saveState();
        showFeedback(`Lugar "${name}" creado.`);
        clearInputs('venue');
    });

    createTableBtn.addEventListener('click', () => {
        const selectedVenueId = venueSelect.value;
        if (!selectedVenueId) {
            showFeedback('Por favor, crea y selecciona un lugar primero.', false);
            return;
        }
        const name = document.getElementById('table-name').value || 'Mesa';
        const width = parseFloat(document.getElementById('table-width').value);
        const height = parseFloat(document.getElementById('table-height').value);
        if (isNaN(width) || isNaN(height) || width <= 0 || height <= 0) {
            showFeedback('Ancho y alto de mesa inválidos.', false);
            return;
        }
        renderTable(document.getElementById(selectedVenueId), name, width, height);
        saveState();
        showFeedback(`Mesa "${name}" añadida.`);
        clearInputs('table');
    });

    updateVenueBtn.addEventListener('click', () => {
        const newName = document.getElementById('venue-name').value;
        const newWidth = parseFloat(document.getElementById('venue-width').value);
        const newHeight = parseFloat(document.getElementById('venue-height').value);
        if (!activeElement || !activeElement.classList.contains('venue') || !newName || newWidth <= 0 || newHeight <= 0) {
            showFeedback('Datos de lugar inválidos para actualizar.', false);
            return;
        }
        const scale = 25;
        activeElement.dataset.name = newName;
        activeElement.dataset.width = newWidth;
        activeElement.dataset.height = newHeight;
        activeElement.style.width = `${newWidth * scale}px`;
        activeElement.style.height = `${newHeight * scale}px`;
        activeElement.querySelector('.venue-name-display').textContent = `${newName} (${newWidth}m x ${newHeight}m)`;
        updateVenueSelector();
        saveState();
        showFeedback(`Lugar "${newName}" actualizado.`);
    });

    deleteVenueBtn.addEventListener('click', () => {
        if (!activeElement || !activeElement.classList.contains('venue')) return;
        if (confirm(`¿Seguro que quieres eliminar el lugar "${activeElement.dataset.name}" y todas sus mesas?`)) {
            const venueName = activeElement.dataset.name;
            activeElement.remove();
            updateVenueSelector();
            saveState();
            deselectAll();
            showFeedback(`Lugar "${venueName}" eliminado.`);
        }
    });

    updateTableBtn.addEventListener('click', () => {
        const newName = document.getElementById('table-name').value;
        const newWidth = parseFloat(document.getElementById('table-width').value);
        const newHeight = parseFloat(document.getElementById('table-height').value);
        if (!activeElement || !activeElement.classList.contains('table') || !newName || newWidth <= 0 || newHeight <= 0) {
            showFeedback('Datos de mesa inválidos para actualizar.', false);
            return;
        }
        const scale = 25;
        activeElement.dataset.width = newWidth;
        activeElement.dataset.height = newHeight;
        activeElement.style.width = `${newWidth * scale}px`;
        activeElement.style.height = `${newHeight * scale}px`;
        activeElement.querySelector('.table-name').textContent = newName;
        // Mover a otro lugar si se cambió en el dropdown
        const newVenueId = venueSelect.value;
        if (activeElement.parentElement.id !== newVenueId) {
            document.getElementById(newVenueId).appendChild(activeElement);
            showFeedback(`Mesa movida a "${document.getElementById(newVenueId).dataset.name}".`);
        }
        saveState();
        showFeedback(`Mesa "${newName}" actualizada.`);
    });

    deleteTableBtn.addEventListener('click', () => {
        if (!activeElement || !activeElement.classList.contains('table')) return;
        const tableName = activeElement.querySelector('.table-name').textContent;
        if (confirm(`¿Seguro que quieres eliminar la mesa "${tableName}"?`)) {
            activeElement.remove();
            saveState();
            deselectAll();
            showFeedback(`Mesa "${tableName}" eliminada.`);
        }
    });

    // --- LÓGICA DE SELECCIÓN Y MOVIMIENTO ---
    function deselectAll() {
        if (activeElement) {
            activeElement.classList.remove('selected');
            activeElement = null;
        }
        clearInputs();
        setVenueFormState(false);
        setTableFormState(false);
    }

    function selectElement(element) {
        if (activeElement === element) return;
        deselectAll();
        if (!element) return;

        activeElement = element;
        activeElement.classList.add('selected');

        if (element.classList.contains('venue')) {
            document.getElementById('venue-name').value = element.dataset.name;
            document.getElementById('venue-width').value = element.dataset.width;
            document.getElementById('venue-height').value = element.dataset.height;
            setVenueFormState(true);
        } else if (element.classList.contains('table')) {
            document.getElementById('table-name').value = element.querySelector('.table-name').textContent;
            document.getElementById('table-width').value = element.dataset.width;
            document.getElementById('table-height').value = element.dataset.height;
            venueSelect.value = element.parentElement.id;
            setTableFormState(true);
        }
    }

    function onDragStart(e) {
        e.stopPropagation();
        if (isRotating) return;
        selectElement(e.currentTarget);
        isDragging = true;
        activeElement.style.cursor = 'grabbing';
        initialMouseX = e.clientX;
        initialMouseY = e.clientY;
        initialElementX = activeElement.offsetLeft;
        initialElementY = activeElement.offsetTop;
        document.addEventListener('mousemove', onDrag);
        document.addEventListener('mouseup', onDragEnd);
    }

    function onDrag(e) {
        if (!isDragging || !activeElement) return;
        const dx = e.clientX - initialMouseX, dy = e.clientY - initialMouseY;
        let newX = initialElementX + dx, newY = initialElementY + dy;
        const parentRect = activeElement.parentElement.getBoundingClientRect();

        if (activeElement.classList.contains('table')) {
            const { offsetWidth: w, offsetHeight: h } = activeElement;
            const angle = parseFloat(activeElement.dataset.rotation || 0) * (Math.PI / 180);
            const sin = Math.sin(angle), cos = Math.cos(angle);
            const cx = w / 2, cy = h / 2;
            const corners = [{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];
            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            corners.forEach(p => {
                const rotX = (p.x - cx) * cos - (p.y - cy) * sin + cx;
                const rotY = (p.x - cx) * sin + (p.y - cy) * cos + cy;
                minX = Math.min(minX, rotX); maxX = Math.max(maxX, rotX);
                minY = Math.min(minY, rotY); maxY = Math.max(maxY, rotY);
            });
            if (newX + minX < 0) newX = -minX;
            if (newY + minY < 0) newY = -minY;
            if (newX + maxX > parentRect.width) newX = parentRect.width - maxX;
            if (newY + maxY > parentRect.height) newY = parentRect.height - maxY;
        } else {
            if (newX < 0) newX = 0;
            if (newY < 0) newY = 0;
            if (newX + activeElement.offsetWidth > parentRect.width) newX = parentRect.width - activeElement.offsetWidth;
            if (newY + activeElement.offsetHeight > parentRect.height) newY = parentRect.height - activeElement.offsetHeight;
        }
        activeElement.style.left = `${newX}px`;
        activeElement.style.top = `${newY}px`;
    }

    function onDragEnd() {
        if (!isDragging) return;
        if(activeElement) activeElement.style.cursor = 'grab';
        isDragging = false;
        document.removeEventListener('mousemove', onDrag);
        document.removeEventListener('mouseup', onDragEnd);
        saveState();
    }

    function onRotateStart(e) {
        e.stopPropagation();
        isRotating = true;
        activeElement = e.currentTarget.parentElement;
        selectElement(activeElement);
        document.addEventListener('mousemove', onRotate);
        document.addEventListener('mouseup', onRotateEnd);
    }

    function onRotate(e) {
        if (!isRotating || !activeElement) return;
        const rect = activeElement.getBoundingClientRect();
        const angle = Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2)) * (180 / Math.PI) + 90;
        activeElement.style.transform = `rotate(${angle}deg)`;
        activeElement.dataset.rotation = angle;
    }

    function onRotateEnd() {
        isRotating = false;
        document.removeEventListener('mousemove', onRotate);
        document.removeEventListener('mouseup', onRotateEnd);
        saveState();
    }

    venueContainer.addEventListener('mousedown', (e) => {
        if (e.target === venueContainer) deselectAll();
    });

    // --- INICIALIZACIÓN ---
    loadState();
    deselectAll(); // Asegurar estado inicial limpio
});