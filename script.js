// ==========================================
// CONFIGURATION & GLOBAL STATE
// ==========================================
let apiKey = localStorage.getItem('weather_api_key') || '';
let lastSearchedCity = localStorage.getItem('last_searched_city') || 'London';
let todos = JSON.parse(localStorage.getItem('todos')) || [];
let activeTodoFilter = 'all';

// ==========================================
// TOAST NOTIFICATION SYSTEM
// ==========================================
const toastContainer = document.getElementById('toast-container');

function showToast(message, type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
        error: `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`,
        info: `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`
    };

    toast.innerHTML = `${icons[type] || icons.info}<span>${message}</span>`;
    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, duration);
}


// ==========================================
// THEME TOGGLE
// ==========================================
const themeToggleBtn = document.getElementById('theme-toggle-btn');

function initTheme() {
    const savedTheme = localStorage.getItem('app_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
}

themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('app_theme', next);
    showToast(`Switched to ${next} mode`, 'info', 2000);
});

initTheme();


// ==========================================
// WEATHER APPLICATION LOGIC
// ==========================================

// DOM Elements - Weather
const weatherSearchInput = document.getElementById('weather-search-input');
const weatherSearchBtn = document.getElementById('weather-search-btn');
const apiKeyToggleBtn = document.getElementById('api-key-toggle-btn');
const apiKeyConfig = document.getElementById('api-key-config');
const apiKeyInput = document.getElementById('api-key-input');
const saveKeyBtn = document.getElementById('save-key-btn');

const weatherDisplay = document.getElementById('weather-display');
const weatherStatus = document.getElementById('weather-status');
const weatherStatusText = document.getElementById('weather-status-text');
const weatherError = document.getElementById('weather-error');

const cityEl = document.getElementById('weather-city');
const weatherDateEl = document.getElementById('weather-date');
const tempEl = document.getElementById('weather-temp');
const descEl = document.getElementById('weather-desc');
const iconEl = document.getElementById('weather-icon');
const humidityEl = document.getElementById('weather-humidity');
const windEl = document.getElementById('weather-wind');
const pressureEl = document.getElementById('weather-pressure');
const feelsLikeEl = document.getElementById('weather-feels-like');
const forecastList = document.getElementById('forecast-list');

// Initialize Weather Key Input
if (apiKey) {
    apiKeyInput.value = apiKey;
}

// Toggle API Key Settings View
apiKeyToggleBtn.addEventListener('click', () => {
    apiKeyConfig.classList.toggle('hidden');
});

// Save API Key
saveKeyBtn.addEventListener('click', () => {
    apiKey = apiKeyInput.value.trim();
    localStorage.setItem('weather_api_key', apiKey);
    apiKeyConfig.classList.add('hidden');
    showToast(apiKey ? 'API key saved!' : 'API key cleared — using demo data', 'success');
    // Re-fetch weather for last city using updated key
    fetchWeather(lastSearchedCity);
});

// Search Triggers
weatherSearchBtn.addEventListener('click', () => triggerWeatherSearch());
weatherSearchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') triggerWeatherSearch();
});

function triggerWeatherSearch() {
    const city = weatherSearchInput.value.trim();
    if (city) {
        fetchWeather(city);
    }
}

// Format current date
function formatCurrentDate() {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' };
    return now.toLocaleDateString('en-US', options);
}

// Fetch Weather Data
async function fetchWeather(city) {
    showWeatherStatus('Loading weather data...');
    weatherError.classList.add('hidden');
    weatherDisplay.classList.add('hidden');

    // If no key is set, use Demo Mock Data to verify UI
    if (!apiKey) {
        setTimeout(() => {
            getDemoWeatherData(city);
        }, 600);
        return;
    }

    try {
        const response = await fetch(
            `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`
        );
        
        if (!response.ok) {
            throw new Error('City not found');
        }

        const data = await response.json();
        displayWeatherData({
            name: data.name,
            temp: Math.round(data.main.temp),
            desc: data.weather[0].description,
            iconUrl: `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`,
            humidity: `${data.main.humidity}%`,
            wind: `${data.wind.speed} m/s`,
            pressure: `${data.main.pressure} hPa`,
            feelsLike: `${Math.round(data.main.feels_like)}°C`,
            isDemo: false
        });
        
        // Save successfully searched city
        lastSearchedCity = data.name;
        localStorage.setItem('last_searched_city', lastSearchedCity);

        // Fetch 5-day forecast
        fetchForecast(city);
    } catch (error) {
        hideWeatherStatus();
        weatherError.textContent = `Error: ${error.message || 'Could not fetch weather'}. Double-check your API key or city name.`;
        weatherError.classList.remove('hidden');
        showToast('Could not fetch weather data', 'error');
    }
}

// Fetch 5-day Forecast
async function fetchForecast(city) {
    if (!apiKey) {
        getDemoForecast();
        return;
    }

    try {
        const response = await fetch(
            `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`
        );
        if (!response.ok) return;

        const data = await response.json();
        // Group by day and pick midday forecast
        const dailyForecasts = [];
        const seen = new Set();
        data.list.forEach(item => {
            const date = item.dt_txt.split(' ')[0];
            const hour = parseInt(item.dt_txt.split(' ')[1].split(':')[0]);
            if (!seen.has(date) && hour >= 11 && hour <= 14) {
                seen.add(date);
                dailyForecasts.push({
                    day: new Date(item.dt * 1000).toLocaleDateString('en-US', { weekday: 'short' }),
                    temp: Math.round(item.main.temp),
                    tempLow: Math.round(item.main.temp_min),
                    icon: item.weather[0].icon,
                    desc: item.weather[0].description
                });
            }
        });

        displayForecast(dailyForecasts.slice(0, 5));
    } catch (e) {
        // Silently fail for forecast
    }
}

// Display Weather
function displayWeatherData(data) {
    hideWeatherStatus();
    cityEl.textContent = data.isDemo ? `${data.name} (Demo)` : data.name;
    weatherDateEl.textContent = formatCurrentDate();
    tempEl.textContent = data.temp;
    descEl.textContent = data.desc;
    iconEl.src = data.iconUrl;
    iconEl.alt = data.desc;
    humidityEl.textContent = data.humidity;
    windEl.textContent = data.wind;
    pressureEl.textContent = data.pressure || '1013 hPa';
    feelsLikeEl.textContent = data.feelsLike || `${data.temp}°C`;
    weatherDisplay.classList.remove('hidden');
}

// Display 5-day Forecast
function displayForecast(forecasts) {
    forecastList.innerHTML = '';
    forecasts.forEach(f => {
        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <div class="forecast-day">${f.day}</div>
            <img class="forecast-icon" src="https://openweathermap.org/img/wn/${f.icon}@2x.png" alt="${f.desc}">
            <div class="forecast-temp">${f.temp}°<span class="forecast-temp-low">${f.tempLow}°</span></div>
        `;
        forecastList.appendChild(card);
    });
}

function showWeatherStatus(text) {
    weatherStatusText.textContent = text;
    weatherStatus.classList.remove('hidden');
}

function hideWeatherStatus() {
    weatherStatus.classList.add('hidden');
}

// Mock Data Generator for direct verification without API key
function getDemoWeatherData(city) {
    const cleanCity = city.trim().toLowerCase();
    const demoCities = {
        london: { name: 'London', temp: 18, desc: 'scattered clouds', icon: '03d', humidity: '72%', wind: '4.5 m/s', pressure: '1015 hPa', feelsLike: '17°C' },
        tokyo: { name: 'Tokyo', temp: 26, desc: 'clear sky', icon: '01d', humidity: '55%', wind: '2.1 m/s', pressure: '1010 hPa', feelsLike: '28°C' },
        'new york': { name: 'New York', temp: 22, desc: 'light rain', icon: '10d', humidity: '80%', wind: '5.2 m/s', pressure: '1008 hPa', feelsLike: '24°C' },
        paris: { name: 'Paris', temp: 19, desc: 'few clouds', icon: '02d', humidity: '64%', wind: '3.1 m/s', pressure: '1018 hPa', feelsLike: '18°C' },
        sydney: { name: 'Sydney', temp: 15, desc: 'broken clouds', icon: '04d', humidity: '60%', wind: '6.7 m/s', pressure: '1022 hPa', feelsLike: '13°C' },
        mumbai: { name: 'Mumbai', temp: 32, desc: 'haze', icon: '50d', humidity: '78%', wind: '3.6 m/s', pressure: '1006 hPa', feelsLike: '38°C' },
        berlin: { name: 'Berlin', temp: 16, desc: 'overcast clouds', icon: '04d', humidity: '68%', wind: '4.2 m/s', pressure: '1014 hPa', feelsLike: '14°C' },
        dubai: { name: 'Dubai', temp: 42, desc: 'clear sky', icon: '01d', humidity: '25%', wind: '3.8 m/s', pressure: '1001 hPa', feelsLike: '47°C' }
    };

    const data = demoCities[cleanCity] || {
        name: city.charAt(0).toUpperCase() + city.slice(1),
        temp: Math.floor(Math.random() * 20) + 10,
        desc: 'overcast clouds',
        icon: '04d',
        humidity: `${Math.floor(Math.random() * 40) + 50}%`,
        wind: `${(Math.random() * 6 + 1).toFixed(1)} m/s`,
        pressure: `${Math.floor(Math.random() * 30) + 1000} hPa`,
        feelsLike: `${Math.floor(Math.random() * 20) + 8}°C`
    };

    displayWeatherData({
        name: data.name,
        temp: data.temp,
        desc: data.desc,
        iconUrl: `https://openweathermap.org/img/wn/${data.icon}@2x.png`,
        humidity: data.humidity,
        wind: data.wind,
        pressure: data.pressure,
        feelsLike: data.feelsLike,
        isDemo: true
    });

    lastSearchedCity = data.name;
    localStorage.setItem('last_searched_city', lastSearchedCity);

    // Generate demo forecast
    getDemoForecast();
}

// Demo 5-day Forecast
function getDemoForecast() {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const icons = ['01d', '02d', '03d', '10d', '04d', '01d', '09d'];
    const forecasts = [];
    const today = new Date();

    for (let i = 1; i <= 5; i++) {
        const futureDate = new Date(today);
        futureDate.setDate(today.getDate() + i);
        const baseTemp = Math.floor(Math.random() * 15) + 12;
        forecasts.push({
            day: days[futureDate.getDay()],
            temp: baseTemp + Math.floor(Math.random() * 5),
            tempLow: baseTemp - Math.floor(Math.random() * 5),
            icon: icons[Math.floor(Math.random() * icons.length)],
            desc: 'demo weather'
        });
    }

    displayForecast(forecasts);
}


// ==========================================
// TODO APPLICATION LOGIC
// ==========================================

// DOM Elements - Todo
const todoInput = document.getElementById('todo-input');
const todoAddBtn = document.getElementById('todo-add-btn');
const todoList = document.getElementById('todo-list');
const filterBtns = document.querySelectorAll('.filter-btn');
const clearCompletedBtn = document.getElementById('clear-completed-btn');
const todoCountBadge = document.getElementById('todo-count-badge');
const todoProgressContainer = document.getElementById('todo-progress-container');
const todoProgressFill = document.getElementById('todo-progress-fill');
const todoProgressText = document.getElementById('todo-progress-text');
const todoEmptyState = document.getElementById('todo-empty-state');

// Todo Event Listeners
todoAddBtn.addEventListener('click', () => addTodo());
todoInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addTodo();
});

// Setup Filter Buttons
filterBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        filterBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        activeTodoFilter = e.target.getAttribute('data-filter');
        renderTodos();
    });
});

// Clear Completed
clearCompletedBtn.addEventListener('click', () => {
    const completedCount = todos.filter(t => t.completed).length;
    if (completedCount === 0) return;
    todos = todos.filter(todo => !todo.completed);
    saveTodos();
    renderTodos();
    showToast(`Cleared ${completedCount} completed task${completedCount > 1 ? 's' : ''}`, 'success');
});

// Add Task
function addTodo() {
    const text = todoInput.value.trim();
    if (!text) return;

    const newTodo = {
        id: Date.now(),
        text: text,
        completed: false,
        createdAt: new Date().toISOString()
    };

    todos.push(newTodo);
    saveTodos();
    renderTodos();
    todoInput.value = '';
    todoInput.focus();
    showToast('Task added!', 'success', 2000);
}

// Delete Task
function deleteTodo(id) {
    const todoItem = document.querySelector(`[data-todo-id="${id}"]`);
    if (todoItem) {
        todoItem.style.transform = 'translateX(100%)';
        todoItem.style.opacity = '0';
        setTimeout(() => {
            todos = todos.filter(todo => todo.id !== id);
            saveTodos();
            renderTodos();
        }, 250);
    } else {
        todos = todos.filter(todo => todo.id !== id);
        saveTodos();
        renderTodos();
    }
}

// Toggle Task Complete Status
function toggleTodoComplete(id) {
    todos = todos.map(todo => {
        if (todo.id === id) {
            return { ...todo, completed: !todo.completed };
        }
        return todo;
    });
    saveTodos();
    renderTodos();
}

// Save to LocalStorage
function saveTodos() {
    localStorage.setItem('todos', JSON.stringify(todos));
}

// Update Todo Stats (badge, progress, clear button)
function updateTodoStats() {
    const total = todos.length;
    const completed = todos.filter(t => t.completed).length;
    const active = total - completed;

    // Badge
    if (active > 0) {
        todoCountBadge.textContent = active;
        todoCountBadge.classList.remove('hidden');
    } else {
        todoCountBadge.classList.add('hidden');
    }

    // Progress
    if (total > 0) {
        todoProgressContainer.classList.remove('hidden');
        const pct = Math.round((completed / total) * 100);
        todoProgressFill.style.width = `${pct}%`;
        todoProgressText.textContent = `${completed}/${total} completed`;
    } else {
        todoProgressContainer.classList.add('hidden');
    }

    // Clear completed button
    if (completed > 0) {
        clearCompletedBtn.classList.remove('hidden');
    } else {
        clearCompletedBtn.classList.add('hidden');
    }
}

// Render Todo List based on active filter
function renderTodos() {
    todoList.innerHTML = '';
    
    const filteredTodos = todos.filter(todo => {
        if (activeTodoFilter === 'active') return !todo.completed;
        if (activeTodoFilter === 'completed') return todo.completed;
        return true; // 'all'
    });

    // Empty state
    if (todos.length === 0) {
        todoEmptyState.classList.remove('hidden');
        todoList.classList.add('hidden');
    } else {
        todoEmptyState.classList.add('hidden');
        todoList.classList.remove('hidden');
    }

    if (filteredTodos.length === 0 && todos.length > 0) {
        const emptyMsg = document.createElement('li');
        emptyMsg.className = 'status-message';
        emptyMsg.textContent = `No ${activeTodoFilter === 'all' ? '' : activeTodoFilter} tasks.`;
        todoList.appendChild(emptyMsg);
        updateTodoStats();
        return;
    }

    filteredTodos.forEach((todo, index) => {
        const li = document.createElement('li');
        li.className = `todo-item ${todo.completed ? 'completed' : ''}`;
        li.setAttribute('data-todo-id', todo.id);
        li.style.animationDelay = `${index * 0.04}s`;
        
        // Item contents container (checkbox + text)
        const contentDiv = document.createElement('div');
        contentDiv.className = 'todo-item-content';
        contentDiv.addEventListener('click', () => toggleTodoComplete(todo.id));

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'todo-checkbox';
        checkbox.checked = todo.completed;
        checkbox.addEventListener('click', (e) => e.stopPropagation()); // prevent double toggle
        checkbox.addEventListener('change', () => toggleTodoComplete(todo.id));

        const textSpan = document.createElement('span');
        textSpan.className = 'todo-text';
        textSpan.textContent = todo.text;

        contentDiv.appendChild(checkbox);
        contentDiv.appendChild(textSpan);

        // Delete button
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'icon-btn todo-delete-btn';
        deleteBtn.title = 'Delete Task';
        deleteBtn.ariaLabel = 'Delete Task';
        deleteBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>`;
        deleteBtn.addEventListener('click', () => deleteTodo(todo.id));

        li.appendChild(contentDiv);
        li.appendChild(deleteBtn);
        todoList.appendChild(li);
    });

    updateTodoStats();
}


// ==========================================
// APP INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    // Load last searched weather city
    fetchWeather(lastSearchedCity);
    
    // Load existing todo tasks
    renderTodos();
});
