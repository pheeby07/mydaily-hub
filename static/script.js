class DailyHub {
    constructor() {
        this.currentUser = JSON.parse(localStorage.getItem('dailyHubUser'));
        this.notes = JSON.parse(localStorage.getItem('dailyHubNotes') || '[]');
        this.events = JSON.parse(localStorage.getItem('dailyHubEvents') || '[]');
        this.medications = JSON.parse(localStorage.getItem('dailyHubMedications') || '[]');
        this.period = JSON.parse(localStorage.getItem('dailyHubPeriod') || 'null');
        this.noteContent = document.querySelector('#notes textarea');
        this.noteType = 'text';
        this.mediaRecorder = null;
        this.voiceChunks = [];
        this.voiceData = '';
        this.init();
    }

    init() {
        document.querySelectorAll('.nav-btn').forEach(button => {
            button.addEventListener('click', () => this.switchTab(button.getAttribute('onclick').match(/'([^']+)'/)[1]));
        });
        this.get('login-button').addEventListener('click', () => this.login(false));
        this.get('signup-button').addEventListener('click', () => this.showSignupForm());
        this.get('signup-submit-button').addEventListener('click', () => this.login(true));
        this.get('signup-cancel-button').addEventListener('click', () => this.showLoginForm());
        document.querySelectorAll('#logout-button').forEach(button => button.addEventListener('click', () => this.logout()));
        this.get('menu-button')?.addEventListener('click', () => this.toggleMenu());
        this.get('account-menu-button')?.addEventListener('click', () => {
            this.switchTab('account');
            const submenu = this.get('account-submenu');
            const button = this.get('account-menu-button');
            const isHidden = submenu.classList.toggle('hidden');
            button.setAttribute('aria-expanded', String(!isHidden));
        });
        this.get('settings-menu-button')?.addEventListener('click', () => this.selectMenuAction(() => alert('Settings will be available soon.')));
        this.get('switch-account-button')?.addEventListener('click', () => this.selectMenuAction(() => this.switchTab('account')));
        this.get('menu-logout-button')?.addEventListener('click', () => this.selectMenuAction(() => this.logout()));
        this.get('medicine-unit').addEventListener('change', () => this.updateDoseField());
        this.get('medicine-for').addEventListener('change', () => this.updateMedicinePersonField());
        this.get('add-note-button').addEventListener('click', () => this.addNote());
        this.get('note-type').addEventListener('change', event => this.changeNoteType(event.target.value));
        this.get('clear-canvas-button').addEventListener('click', () => this.clearCanvas());
        this.get('record-note-button').addEventListener('click', () => this.toggleVoiceRecording());
        this.setupCanvas();
        document.querySelectorAll('#add-event-button').forEach(button => button.addEventListener('click', () => this.addEvent()));
        this.get('add-medication-button').addEventListener('click', () => this.addMedication());
        this.get('save-period-button').addEventListener('click', () => this.savePeriod());
        this.get('notification-button')?.addEventListener('click', () => this.toggleNotifications());
        this.get('clear-notifications-button')?.addEventListener('click', () => this.clearNotifications());
        this.renderNotes();
        this.renderEvents();
        this.renderMedications();
        this.checkMedicationReminders();
        window.setInterval(() => this.checkMedicationReminders(), 30000);
        window.setInterval(() => this.checkEventReminders(), 30000);
        window.setInterval(() => this.checkPeriodReminder(), 60000);
        this.updateProfile();
        this.updateDoseField();
        this.updateMedicinePersonField();
        this.renderPeriodTracker();
        this.checkPeriodReminder();
        this.loadWeatherByLocation();
    }

    get(id) {
        return document.getElementById(id);
    }

    switchTab(tabName) {
        document.querySelectorAll('.tab-content').forEach(tab => tab.classList.toggle('active', tab.id === tabName));
        document.querySelectorAll('.nav-btn').forEach(button => {
            button.classList.toggle('active', button.getAttribute('onclick').includes(`'${tabName}'`));
        });
    }

    login(isSignup) {
        const username = this.get('username').value.trim();
        const email = this.get('email').value.trim();
        const password = this.get('password').value;
        if (!username || !email || !password) return alert('Please fill in all fields.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return alert('Please enter a valid email.');
        if (isSignup && password.length < 6) return alert('Password must be at least 6 characters.');
        const gender = isSignup ? this.get('gender').value : this.currentUser?.gender || '';
        if (isSignup && !gender) return alert('Please select your gender to complete registration.');
        this.currentUser = { username, email, gender };
        localStorage.setItem('dailyHubUser', JSON.stringify(this.currentUser));
        this.get('auth-section').classList.add('hidden');
        this.updateProfile();
        this.get('password').value = '';
        this.showLoginForm();
        this.updatePeriodVisibility();
    }

    showSignupForm() {
        this.get('gender-group').classList.remove('hidden');
        this.get('login-button').classList.add('hidden');
        this.get('signup-button').classList.add('hidden');
        this.get('signup-submit-button').classList.remove('hidden');
        this.get('signup-cancel-button').classList.remove('hidden');
    }

    showLoginForm() {
        this.get('gender-group').classList.add('hidden');
        this.get('login-button').classList.remove('hidden');
        this.get('signup-button').classList.remove('hidden');
        this.get('signup-submit-button').classList.add('hidden');
        this.get('signup-cancel-button').classList.add('hidden');
        this.get('gender').value = '';
    }

    logout() {
        localStorage.removeItem('dailyHubUser');
        this.currentUser = null;
        this.get('auth-section').classList.remove('hidden');
        this.get('profile-section').classList.add('hidden');
        this.updatePeriodVisibility();
        this.switchTab('home');
    }

    updateProfile() {
        const profile = this.get('profile-section');
        if (!this.currentUser) {
            profile.classList.add('hidden');
            return;
        }
        profile.classList.remove('hidden');
        this.get('auth-section').classList.add('hidden');
        this.get('profile-username').textContent = this.currentUser.username;
        this.get('profile-email').textContent = this.currentUser.email;
        this.updatePeriodVisibility();
        this.updateStats();
    }

    updatePeriodVisibility() {
        const isFemale = this.currentUser?.gender === 'female';
        this.get('periods').classList.toggle('hidden', !isFemale);
        const periodButton = document.querySelector(".nav-btn[onclick=\"navigateTo('periods')\"]");
        if (periodButton) periodButton.classList.toggle('hidden', !isFemale);
    }

    savePeriod() {
        if (!this.currentUser || this.currentUser.gender !== 'female') return;
        const lastStart = this.get('last-period-date').value;
        const cycleLength = Number(this.get('cycle-length').value) || 28;
        if (!lastStart) return alert('Please enter the first day of your last period.');
        this.period = { lastStart, cycleLength, reminderKey: '' };
        localStorage.setItem('dailyHubPeriod', JSON.stringify(this.period));
        this.renderPeriodTracker();
        this.checkPeriodReminder();
    }

    renderPeriodTracker() {
        if (!this.period) return;
        this.get('last-period-date').value = this.period.lastStart;
        this.get('cycle-length').value = this.period.cycleLength;
        const nextDate = this.addDays(this.period.lastStart, this.period.cycleLength);
        const reminderDate = this.addDays(nextDate, -3);
        this.get('period-result').textContent = `Expected next period: ${this.formatDate(nextDate)}. Reminder date: ${this.formatDate(reminderDate)}.`;
    }

    checkPeriodReminder() {
        if (!this.currentUser || this.currentUser.gender !== 'female' || !this.period) return;
        const nextDate = this.addDays(this.period.lastStart, this.period.cycleLength);
        const reminderDate = this.addDays(nextDate, -3);
        const today = this.today();
        const reminderKey = `${nextDate}-${reminderDate}`;
        if (today === reminderDate && this.period.reminderKey !== reminderKey) {
            this.period.reminderKey = reminderKey;
            localStorage.setItem('dailyHubPeriod', JSON.stringify(this.period));
            this.notify('Period reminder', `Your next period is expected on ${this.formatDate(nextDate)}.`);
        }
    }

    addDays(dateString, days) {
        const date = new Date(`${dateString}T00:00:00`);
        date.setDate(date.getDate() + days);
        return this.localDate(date);
    }

    localDate(date) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    formatDate(dateString) {
        return new Date(`${dateString}T00:00:00`).toLocaleDateString();
    }

    addNote() {
        if (!this.currentUser) return alert('Please login first.');
        const title = this.get('note-title').value.trim();
        const note = this.getNoteData();
        if (!title || !note.content) return alert('Please enter content for your note.');
        this.notes.unshift({ id: Date.now(), title, type: this.noteType, content: note.content, created: new Date().toLocaleString() });
        this.get('note-title').value = '';
        this.resetNoteEditor();
        this.save();
        this.renderNotes();
    }

    changeNoteType(type) {
        this.noteType = type;
        document.querySelectorAll('.note-editor').forEach(editor => editor.classList.add('hidden'));
        this.get(`${type}-note-editor`).classList.remove('hidden');
        if (type === 'drawing') this.resizeCanvas();
    }

    getNoteData() {
        if (this.noteType === 'text') return { content: this.get('note-content').value.trim() };
        if (this.noteType === 'list') {
            const items = this.get('note-list-content').value.split('\n').map(item => item.trim()).filter(Boolean);
            return { content: items.join('\n') };
        }
        if (this.noteType === 'drawing') return { content: this.get('note-canvas').toDataURL('image/png') };
        return { content: this.voiceData };
    }

    resetNoteEditor() {
        this.get('note-content').value = '';
        this.get('note-list-content').value = '';
        this.clearCanvas();
        this.voiceData = '';
        this.get('note-audio-preview').removeAttribute('src');
        this.get('note-audio-preview').classList.add('hidden');
        this.get('recording-status').textContent = 'No voice recording.';
        this.changeNoteType('text');
        this.get('note-type').value = 'text';
    }

    setupCanvas() {
        const canvas = this.get('note-canvas');
        const context = canvas.getContext('2d');
        context.lineWidth = 3;
        context.lineCap = 'round';
        context.strokeStyle = '#333';
        let drawing = false;
        const position = event => {
            const bounds = canvas.getBoundingClientRect();
            return { x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height };
        };
        canvas.addEventListener('pointerdown', event => { drawing = true; const point = position(event); context.beginPath(); context.moveTo(point.x, point.y); canvas.setPointerCapture(event.pointerId); });
        canvas.addEventListener('pointermove', event => { if (!drawing) return; const point = position(event); context.lineTo(point.x, point.y); context.stroke(); });
        canvas.addEventListener('pointerup', () => { drawing = false; });
        canvas.addEventListener('pointerleave', () => { drawing = false; });
        this.resizeCanvas = () => { canvas.style.height = `${Math.min(260, Math.max(180, canvas.clientWidth * .35))}px`; };
        this.resizeCanvas();
    }

    clearCanvas() {
        const canvas = this.get('note-canvas');
        canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    }

    async toggleVoiceRecording() {
        const button = this.get('record-note-button');
        if (this.mediaRecorder?.state === 'recording') {
            this.mediaRecorder.stop();
            button.textContent = 'Start recording';
            this.get('recording-status').textContent = 'Recording saved.';
            return;
        }
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return alert('Voice recording is not supported by this browser.');
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.voiceChunks = [];
            this.mediaRecorder = new MediaRecorder(stream);
            this.mediaRecorder.ondataavailable = event => this.voiceChunks.push(event.data);
            this.mediaRecorder.onstop = () => {
                stream.getTracks().forEach(track => track.stop());
                const blob = new Blob(this.voiceChunks, { type: this.mediaRecorder.mimeType || 'audio/webm' });
                const reader = new FileReader();
                reader.onloadend = () => { this.voiceData = reader.result; this.get('note-audio-preview').src = this.voiceData; this.get('note-audio-preview').classList.remove('hidden'); };
                reader.readAsDataURL(blob);
            };
            this.mediaRecorder.start();
            button.textContent = 'Stop recording';
            this.get('recording-status').textContent = 'Recording...';
        } catch (error) {
            alert('Microphone permission is required for voice notes.');
        }
    }

    renderNotes() {
        const list = this.get('notes-list');
        if (!list) return;
        list.innerHTML = this.notes.length ? this.notes.map(note => `
            <article class="note-item"><h4>${this.escape(note.title)}</h4>
            ${this.renderNoteContent(note)}<small>${note.created}</small>
            <button class="btn btn-danger" data-note-id="${note.id}">Delete</button></article>`).join('') : '<p>No notes yet.</p>';
        list.querySelectorAll('[data-note-id]').forEach(button => button.addEventListener('click', () => {
            this.notes = this.notes.filter(note => note.id !== Number(button.dataset.noteId));
            this.save();
            this.renderNotes();
        }));
    }

    renderNoteContent(note) {
        if (note.type === 'drawing') return `<img class="saved-drawing" src="${note.content}" alt="Saved drawing">`;
        if (note.type === 'voice') return `<audio controls class="saved-voice" src="${note.content}"></audio>`;
        if (note.type === 'list') return `<ul class="saved-checklist">${this.escape(note.content).split('\n').map(item => `<li>${item}</li>`).join('')}</ul>`;
        return `<p>${this.escape(note.content)}</p>`;
    }

    addEvent() {
        if (!this.currentUser) return alert('Please login first.');
        const title = this.get('event-title').value.trim();
        const date = this.get('event-datetime').value;
        const category = document.querySelector('#events select#event-category')?.value || 'other';
        const reminderEnabled = this.get('event-reminder-enabled').checked;
        if (!title || !date) return alert('Please enter an event title and date.');
        this.events.unshift({ id: Date.now(), title, date, category, reminderEnabled, reminded: false });
        this.get('event-title').value = '';
        this.get('event-datetime').value = '';
        this.get('event-reminder-enabled').checked = false;
        this.save();
        this.renderEvents();
    }

    renderEvents() {
        const list = this.get('events-list');
        if (!list) return;
        list.innerHTML = this.events.length ? this.events.map(event => `
            <article class="event-item ${this.escape(event.category)}"><h4>${this.escape(event.title)}</h4>
            <p>${new Date(event.date).toLocaleString()} (${this.escape(event.category)})</p>
            ${event.reminderEnabled ? '<small class="event-reminder-status">Reminder enabled</small>' : ''}
            <button class="btn btn-danger" data-event-id="${event.id}">Delete</button></article>`).join('') : '<p>No events yet.</p>';
        list.querySelectorAll('[data-event-id]').forEach(button => button.addEventListener('click', () => {
            this.events = this.events.filter(event => event.id !== Number(button.dataset.eventId));
            this.save();
            this.renderEvents();
        }));
    }

    checkEventReminders() {
        const now = Date.now();
        this.events.forEach(event => {
            const eventTime = new Date(event.date).getTime();
            const reminderTime = eventTime - 3600000;
            if (event.reminderEnabled && !event.reminded && now >= reminderTime && now < eventTime) {
                event.reminded = true;
                this.notify('Event reminder', `${event.title} starts at ${new Date(event.date).toLocaleString()}.`);
            }
        });
        this.save();
    }

    addMedication() {
        const medicineFor = this.get('medicine-for').value;
        const personName = this.get('medicine-person').value.trim();
        const name = this.get('medicine-name').value.trim();
        const dose = this.get('medicine-dose').value;
        const unit = this.get('medicine-unit').value;
        const frequency = Number(this.get('medicine-frequency').value);
        const startTime = this.get('medicine-start-time').value;
        const days = Number(this.get('medicine-days').value);
        const minimumDose = unit === 'ml' ? 2.5 : 0.5;
        if ((medicineFor === 'other' && !personName) || !name || !dose || Number(dose) < minimumDose || !startTime || !days) {
            return alert(`Please enter a valid dose. Minimum: ${minimumDose}${unit === 'ml' ? ' ml' : ' pill(s)'}.`);
        }
        this.medications.unshift({ id: Date.now(), medicineFor, personName, name, dose, unit, frequency, startTime, days, startDate: this.today(), takenDates: [], remindedDates: [] });
        this.get('medicine-person').value = '';
        this.get('medicine-name').value = '';
        this.get('medicine-dose').value = '';
        this.get('medicine-start-time').value = '';
        this.get('medicine-days').value = '';
        this.save();
        this.renderMedications();
    }

    updateMedicinePersonField() {
        const personField = this.get('medicine-person');
        const isForOtherPerson = this.get('medicine-for').value === 'other';
        personField.classList.toggle('hidden', !isForOtherPerson);
        personField.required = isForOtherPerson;
    }

    updateDoseField() {
        const unit = this.get('medicine-unit').value;
        const dose = this.get('medicine-dose');
        if (unit === 'ml') {
            dose.min = '2.5';
            dose.step = '0.5';
            dose.placeholder = 'Amount in ml (min 2.5)';
            dose.setAttribute('aria-label', 'Syrup dose in millilitres, minimum 2.5 ml');
            return;
        }
        dose.min = unit === 'pills' ? '0.5' : '1';
        dose.step = unit === 'pills' ? '0.5' : '1';
        dose.placeholder = unit === 'pills' ? 'Number of pills (min 0.5)' : 'Dose amount';
        dose.setAttribute('aria-label', unit === 'pills' ? 'Number of pills, minimum 0.5' : 'Dose amount');
    }

    renderMedications() {
        const list = this.get('medications-list');
        if (!list) return;
        const today = this.today();
        list.innerHTML = this.medications.length ? this.medications.map(medicine => {
            const takenToday = (medicine.takenDates || []).includes(today);
            const recipient = medicine.medicineFor === 'other' ? `For: ${this.escape(medicine.personName)}` : 'For: myself';
            return `<article class="medication-item ${takenToday ? 'taken' : ''}">
                <div class="medication-details"><h4>${this.escape(medicine.name)}</h4>
                <p class="medication-recipient">${recipient}</p>
                <p>Dose: ${this.escape(medicine.dose)} ${this.escape(medicine.unit)} · ${this.escape(medicine.frequency)} time(s) daily · ${this.escape(medicine.days)} day(s)</p>
                <small>Starts at ${this.escape(medicine.startTime)}</small></div>
                <label class="taken-check"><input type="checkbox" data-medication-taken="${medicine.id}" ${takenToday ? 'checked' : ''}> Taken today</label>
                <button class="btn btn-danger btn-small" data-medication-id="${medicine.id}">Delete</button>
            </article>`;
        }).join('') : '<p class="empty-state">No medications added yet.</p>';
        list.querySelectorAll('[data-medication-taken]').forEach(input => input.addEventListener('change', () => {
            const medicine = this.medications.find(item => item.id === Number(input.dataset.medicationTaken));
            if (!medicine) return;
            medicine.takenDates = medicine.takenDates || [];
            medicine.takenDates = input.checked ? [...new Set([...medicine.takenDates, today])] : medicine.takenDates.filter(date => date !== today);
            this.save();
            this.renderMedications();
        }));
        list.querySelectorAll('[data-medication-id]').forEach(button => button.addEventListener('click', () => {
            this.medications = this.medications.filter(item => item.id !== Number(button.dataset.medicationId));
            this.save();
            this.renderMedications();
        }));
    }

    checkMedicationReminders() {
        const now = new Date();
        const currentTime = now.toTimeString().slice(0, 5);
        const today = this.today();
        this.medications.forEach(medicine => {
            medicine.remindedDates = medicine.remindedDates || [];
            const elapsedDays = Math.floor((Date.parse(today) - Date.parse(medicine.startDate)) / 86400000);
            const activeCourse = elapsedDays >= 0 && elapsedDays < medicine.days;
            const dueTimes = this.reminderTimes(medicine.startTime, medicine.frequency);
            if (activeCourse && dueTimes.includes(currentTime) && !medicine.remindedDates.includes(`${today}-${currentTime}`)) {
                medicine.remindedDates.push(`${today}-${currentTime}`);
                const recipient = medicine.medicineFor === 'other' ? ` for ${medicine.personName}` : '';
                this.notify(`Medication reminder: ${medicine.name}`, `Take ${medicine.dose} ${medicine.unit}${recipient}.`);
            }
        });
        this.save();
    }

    reminderTimes(startTime, frequency) {
        const [hours, minutes] = startTime.split(':').map(Number);
        const startMinutes = hours * 60 + minutes;
        return Array.from({ length: frequency }, (_, index) => {
            const totalMinutes = (startMinutes + Math.round(index * 1440 / frequency)) % 1440;
            return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
        });
    }

    today() {
        const date = new Date();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    notify(title, message) {
        const notifications = JSON.parse(localStorage.getItem('dailyHubNotifications') || '[]');
        notifications.unshift({ id: Date.now(), title, message, created: new Date().toLocaleTimeString() });
        localStorage.setItem('dailyHubNotifications', JSON.stringify(notifications.slice(0, 30)));
        this.renderNotifications();
    }

    renderNotifications() {
        const list = this.get('notifications-list');
        const count = this.get('notification-count');
        if (!list || !count) return;
        const notifications = JSON.parse(localStorage.getItem('dailyHubNotifications') || '[]');
        count.textContent = notifications.length;
        count.classList.toggle('hidden', notifications.length === 0);
        list.innerHTML = notifications.length ? notifications.map(item => `<article class="notification-item"><strong>${this.escape(item.title)}</strong><p>${this.escape(item.message)}</p><small>${this.escape(item.created)}</small></article>`).join('') : '<p class="empty-state">No notifications yet.</p>';
    }

    toggleNotifications() {
        const panel = this.get('notification-panel');
        panel.classList.toggle('hidden');
        this.renderNotifications();
    }

    toggleMenu() {
        const panel = this.get('menu-panel');
        const button = this.get('menu-button');
        const isHidden = panel.classList.toggle('hidden');
        button.setAttribute('aria-expanded', String(!isHidden));
    }

    selectMenuAction(action) {
        this.get('menu-panel').classList.add('hidden');
        this.get('menu-button').setAttribute('aria-expanded', 'false');
        this.get('account-submenu').classList.add('hidden');
        this.get('account-menu-button').setAttribute('aria-expanded', 'false');
        action();
    }

    clearNotifications() {
        localStorage.setItem('dailyHubNotifications', '[]');
        this.renderNotifications();
    }

    loadWeatherByLocation() {
        const result = this.get('weather-result');
        const status = this.get('weather-status');
        if (!navigator.geolocation) {
            status.textContent = 'Location detection is not supported.';
            result.textContent = 'Weather could not be loaded.';
            return;
        }
        navigator.geolocation.getCurrentPosition(async ({ coords }) => {
            result.textContent = 'Loading weather...';
            try {
                const weatherResponse = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&temperature_unit=celsius&wind_speed_unit=kmh`);
                const weather = (await weatherResponse.json()).current;
                status.textContent = 'Using your current location';
                this.get('weather-location').textContent = `${coords.latitude.toFixed(2)}, ${coords.longitude.toFixed(2)}`;
                result.innerHTML = `<strong>${Math.round(weather.temperature_2m)}°C</strong><span>Humidity ${weather.relative_humidity_2m}% · Wind ${Math.round(weather.wind_speed_10m)} km/h</span>`;
            } catch (error) {
                status.textContent = 'Unable to load location weather.';
                result.textContent = 'Weather could not be loaded. Check your connection.';
            }
        }, () => {
            status.textContent = 'Location permission is required.';
            result.textContent = 'Allow location access to view weather.';
        });
    }

    save() {
        localStorage.setItem('dailyHubNotes', JSON.stringify(this.notes));
        localStorage.setItem('dailyHubEvents', JSON.stringify(this.events));
        localStorage.setItem('dailyHubMedications', JSON.stringify(this.medications));
        this.updateStats();
    }

    updateStats() {
        this.get('notes-count').textContent = this.notes.length;
        this.get('events-count').textContent = this.events.length;
    }

    escape(value) {
        return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
    }
}

let app;
function navigateTo(tabName) {
    app?.switchTab(tabName);
}
document.addEventListener('DOMContentLoaded', () => { app = new DailyHub(); });
