const canvas = document.getElementById('attentionCanvas');
const ctx = canvas.getContext('2d');
const statsElement = document.getElementById('attentionStats');
const timerElement = document.getElementById('timer');
const summaryElement = document.getElementById('summary');
const finalStatsElement = document.getElementById('finalStats');

let width, height;
let animationId;
let startTime;
const sessionDuration = 90; // seconds

const config = {
    userRadius: 20,
    humanRadius: 40,
    techRadius: 30,
    pullStrength: 8000, // Increased for d^2
    friction: 0.95,
    userAccel: 0.8
};

let userCircle = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    color: '#333',
    trails: []
};

let humanGoal = {
    x: 0,
    y: 0,
    color: '#4a90e2', // Muted blue
    label: 'Human Goal'
};

let techGoals = [];
const numTechGoals = 4;
const techColors = ['#e74c3c', '#f1c40f', '#e67e22', '#c0392b'];

let timeNearHuman = 0;
let timeNearTech = 0;
let totalFrames = 0;

function init() {
    resize();
    userCircle.x = width / 2;
    userCircle.y = height / 2;

    humanGoal.x = width * 0.2;
    humanGoal.y = height / 2;

    techGoals = [];
    for (let i = 0; i < numTechGoals; i++) {
        techGoals.push({
            x: width * (0.6 + Math.random() * 0.3),
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 2,
            vy: (Math.random() - 0.5) * 2,
            color: techColors[i % techColors.length],
            pulse: Math.random() * Math.PI * 2
        });
    }

    startTime = Date.now();
    requestAnimationFrame(animate);
}

function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight - document.querySelector('header').offsetHeight - document.querySelector('footer').offsetHeight;
}

window.addEventListener('resize', resize);

// Input handling
const keys = {};
window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);

let mouseX = null;
let mouseY = null;
canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
});
canvas.addEventListener('touchstart', e => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.touches[0].clientX - rect.left;
    mouseY = e.touches[0].clientY - rect.top;
}, {passive: false});
canvas.addEventListener('touchmove', e => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.touches[0].clientX - rect.left;
    mouseY = e.touches[0].clientY - rect.top;
    e.preventDefault();
}, {passive: false});

function getDistance(x1, y1, x2, y2) {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

function update() {
    const now = Date.now();
    const elapsed = (now - startTime) / 1000;
    const remaining = Math.max(0, sessionDuration - elapsed);
    timerElement.innerText = `Time Remaining: ${Math.ceil(remaining)}s`;

    if (remaining <= 0) {
        endSession();
        return;
    }

    // User input acceleration
    if (mouseX !== null && mouseY !== null) {
        const dx = mouseX - userCircle.x;
        const dy = mouseY - userCircle.y;
        const dist = getDistance(userCircle.x, userCircle.y, mouseX, mouseY);
        if (dist > 5) {
            userCircle.vx += (dx / dist) * config.userAccel;
            userCircle.vy += (dy / dist) * config.userAccel;
        }
    }

    if (keys['ArrowUp']) userCircle.vy -= config.userAccel;
    if (keys['ArrowDown']) userCircle.vy += config.userAccel;
    if (keys['ArrowLeft']) userCircle.vx -= config.userAccel;
    if (keys['ArrowRight']) userCircle.vx += config.userAccel;

    // Tech goal pull
    techGoals.forEach(tech => {
        const dist = getDistance(userCircle.x, userCircle.y, tech.x, tech.y);
        const force = config.pullStrength / Math.max(400, Math.pow(dist, 2)); 
        userCircle.vx += (tech.x - userCircle.x) / dist * force;
        userCircle.vy += (tech.y - userCircle.y) / dist * force;

        // Animate tech goals
        tech.x += tech.vx;
        tech.y += tech.vy;
        tech.pulse += 0.05;
        if (tech.x < 0 || tech.x > width) tech.vx *= -1;
        if (tech.y < 0 || tech.y > height) tech.vy *= -1;
    });

    // Friction and movement
    userCircle.vx *= config.friction;
    userCircle.vy *= config.friction;
    userCircle.x += userCircle.vx;
    userCircle.y += userCircle.vy;

    // Add to trails
    userCircle.trails.push({x: userCircle.x, y: userCircle.y});
    if (userCircle.trails.length > 20) userCircle.trails.shift();

    // Boundaries
    if (userCircle.x < 0) userCircle.x = 0;
    if (userCircle.x > width) userCircle.x = width;
    if (userCircle.y < 0) userCircle.y = 0;
    if (userCircle.y > height) userCircle.y = height;

    // Collision / Proximity Tracking
    totalFrames++;
    let nearHuman = false;
    let nearTech = false;

    if (getDistance(userCircle.x, userCircle.y, humanGoal.x, humanGoal.y) < config.humanRadius + config.userRadius) {
        timeNearHuman++;
        nearHuman = true;
    }

    techGoals.forEach(tech => {
        if (getDistance(userCircle.x, userCircle.y, tech.x, tech.y) < config.techRadius + config.userRadius) {
            timeNearTech++;
            nearTech = true;
        }
    });

    // Visual feedback
    if (nearHuman) userCircle.color = '#2ecc71';
    else if (nearTech) userCircle.color = '#e74c3c';
    else userCircle.color = '#333';

    const humanPct = Math.round((timeNearHuman / totalFrames) * 100);
    const techPct = Math.round((timeNearTech / totalFrames) * 100);
    statsElement.innerText = `Time near human goals: ${humanPct}% | Time near tech goals: ${techPct}%`;
}

function draw() {
    ctx.clearRect(0, 0, width, height);

    // Draw Human Goal
    ctx.beginPath();
    ctx.arc(humanGoal.x, humanGoal.y, config.humanRadius, 0, Math.PI * 2);
    ctx.fillStyle = humanGoal.color;
    ctx.fill();
    ctx.closePath();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(humanGoal.label, humanGoal.x, humanGoal.y + 5);

    // Draw Tech Goals
    techGoals.forEach(tech => {
        const pulseRadius = config.techRadius + Math.sin(tech.pulse) * 5;
        ctx.beginPath();
        ctx.arc(tech.x, tech.y, pulseRadius, 0, Math.PI * 2);
        ctx.fillStyle = tech.color;
        ctx.fill();
        ctx.closePath();
    });

    // Draw Trails
    ctx.beginPath();
    ctx.strokeStyle = userCircle.color + '44'; // Add transparency
    ctx.lineWidth = 2;
    for (let i = 0; i < userCircle.trails.length; i++) {
        const p = userCircle.trails[i];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.closePath();

    // Draw User Circle
    ctx.beginPath();
    ctx.arc(userCircle.x, userCircle.y, config.userRadius, 0, Math.PI * 2);
    ctx.fillStyle = userCircle.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.stroke();
    ctx.closePath();
}

function animate() {
    update();
    draw();
    animationId = requestAnimationFrame(animate);
}

function endSession() {
    cancelAnimationFrame(animationId);
    summaryElement.classList.remove('hidden');
    const humanPct = Math.round((timeNearHuman / totalFrames) * 100);
    const techPct = Math.round((timeNearTech / totalFrames) * 100);
    finalStatsElement.innerText = `Your attention was with human goals: ${humanPct}%
Your attention was with tech goals: ${techPct}%`;
}

init();
