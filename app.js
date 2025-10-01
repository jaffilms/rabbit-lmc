// Game configuration with milk theme
const GAME_CONFIG = {
    canvas: {
        width: 800,
        height: 600
    },
    cell: {
        size: 20
    },
    player: {
        speed: 2,
        size: 18
    },
    enemy: {
        speed: 1.5,
        size: 16
    },
    lives: 3,
    pointsPerCollectible: 10,
    coin: {
        size: 12, // Увеличенный размер монет LMC
        animSpeed: 0.05
    }
};

// Game state
class GameState {
    constructor() {
        this.score = 0;
        this.lives = GAME_CONFIG.lives;
        this.gameRunning = false;
        this.gameWon = false;
        this.gameLost = false;
        this.keys = {};
        this.collectibles = [];
        this.enemies = [];
        this.animFrame = 0;
    }
}

// Audio system
class AudioSystem {
    constructor() {
        this.context = null;
        this.sounds = {};
        this.backgroundMusic = null;
        this.initAudio();
    }

    initAudio() {
        try {
            this.context = new (window.AudioContext || window.webkitAudioContext)();
            this.createSounds();
        } catch (error) {
            console.warn('Web Audio API не поддерживается:', error);
        }
    }

    createTone(frequency, duration, type = 'sine') {
        if (!this.context) return;
        
        const oscillator = this.context.createOscillator();
        const gainNode = this.context.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.context.destination);
        
        oscillator.frequency.value = frequency;
        oscillator.type = type;
        
        gainNode.gain.setValueAtTime(0.1, this.context.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + duration);
        
        oscillator.start(this.context.currentTime);
        oscillator.stop(this.context.currentTime + duration);
    }

    createSounds() {
        this.sounds = {
            collect: () => {
                // Молочный звук сбора монеты
                this.createTone(880, 0.1, 'sine');
                setTimeout(() => this.createTone(1100, 0.1, 'sine'), 50);
            },
            lose: () => this.createTone(200, 0.5, 'sawtooth'),
            victory: () => {
                // Победная мелодия
                this.createTone(523, 0.2);
                setTimeout(() => this.createTone(659, 0.2), 200);
                setTimeout(() => this.createTone(784, 0.2), 400);
                setTimeout(() => this.createTone(1047, 0.4), 600);
            }
        };
    }

    play(soundName) {
        if (this.sounds[soundName]) {
            this.sounds[soundName]();
        }
    }

    startBackgroundMusic() {
        if (!this.context || this.backgroundMusic) return;
        
        // Мелодичная фоновая музыка в молочном стиле
        const playNote = (frequency, startTime, duration) => {
            const oscillator = this.context.createOscillator();
            const gainNode = this.context.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.context.destination);
            
            oscillator.frequency.value = frequency;
            oscillator.type = 'triangle';
            
            gainNode.gain.setValueAtTime(0.03, startTime);
            gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
            
            oscillator.start(startTime);
            oscillator.stop(startTime + duration);
        };

        const melody = [523, 587, 659, 523, 523, 587, 659, 523, 659, 698, 784, 659, 698, 784];
        const startTime = this.context.currentTime;
        
        melody.forEach((note, index) => {
            playNote(note, startTime + index * 0.6, 0.5);
        });

        this.backgroundMusic = setInterval(() => {
            const currentTime = this.context.currentTime;
            melody.forEach((note, index) => {
                playNote(note, currentTime + index * 0.6, 0.5);
            });
        }, 8400);
    }

    stopBackgroundMusic() {
        if (this.backgroundMusic) {
            clearInterval(this.backgroundMusic);
            this.backgroundMusic = null;
        }
    }
}

// Maze generation
class Maze {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.grid = [];
        this.generate();
    }

    generate() {
        // Классический лабиринт Pacman
        const maze = [
            "####################################",
            "#..................#................#",
            "#.####.#####.######.######.#####.####.",
            "#.####.#####.######.######.#####.####.",
            "#..................................#",
            "#.####.##.############.##.####.#",
            "#......##......##......##......#",
            "######.######  ##  ######.######",
            "     #.######  ##  ######.#     ",
            "     #.##              ##.#     ",
            "     #.## ###    ### ##.#     ",
            "######.## #        # ##.######",
            "      .   #        #   .      ",
            "######.## #        # ##.######",
            "     #.## ########## ##.#     ",
            "     #.##            ##.#     ",
            "     #.## ########## ##.#     ",
            "######.## ########## ##.######",
            "#..................#................#",
            "#.####.#####.######.######.#####.####.",
            "#...##................##...#",
            "###.##.##.########.##.##.###",
            "#......##....##....##......#",
            "#.##########.##.##########.#",
            "#..................................#",
            "####################################"
        ];

        this.grid = maze.map(row => row.split(''));
        this.width = this.grid[0].length;
        this.height = this.grid.length;
    }

    isWall(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
            return true;
        }
        return this.grid[y][x] === '#';
    }

    isCollectible(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
            return false;
        }
        return this.grid[y][x] === '.';
    }
}

// Player (Creamy Rabbit) class
class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.targetX = x;
        this.targetY = y;
        this.direction = { x: 0, y: 0 };
        this.nextDirection = { x: 0, y: 0 };
        this.size = GAME_CONFIG.player.size;
        this.speed = GAME_CONFIG.player.speed;
        this.animFrame = 0;
    }

    update(maze) {
        this.animFrame += 0.1;
        
        // Проверяем, можем ли изменить направление
        const nextX = Math.floor((this.x + this.nextDirection.x * this.size/2) / GAME_CONFIG.cell.size);
        const nextY = Math.floor((this.y + this.nextDirection.y * this.size/2) / GAME_CONFIG.cell.size);
        
        if (!maze.isWall(nextX, nextY) && (this.nextDirection.x !== 0 || this.nextDirection.y !== 0)) {
            this.direction = { ...this.nextDirection };
            this.nextDirection = { x: 0, y: 0 };
        }

        // Движение
        const newX = this.x + this.direction.x * this.speed;
        const newY = this.y + this.direction.y * this.speed;
        
        const cellX = Math.floor(newX / GAME_CONFIG.cell.size);
        const cellY = Math.floor(newY / GAME_CONFIG.cell.size);
        
        if (!maze.isWall(cellX, cellY)) {
            this.x = newX;
            this.y = newY;
        } else {
            this.direction = { x: 0, y: 0 };
        }

        // Телепорт через границы экрана
        if (this.x < 0) this.x = maze.width * GAME_CONFIG.cell.size;
        if (this.x > maze.width * GAME_CONFIG.cell.size) this.x = 0;
    }

    setDirection(x, y) {
        this.nextDirection = { x, y };
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        // Рисуем кремового кролика
        ctx.fillStyle = '#FFF8DC'; // Кремово-белый цвет
        ctx.strokeStyle = '#DDD';
        ctx.lineWidth = 2;
        
        // Тело
        ctx.beginPath();
        ctx.arc(0, 0, this.size/2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Уши
        ctx.fillStyle = '#FFF8DC';
        ctx.beginPath();
        ctx.ellipse(-6, -10, 3, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        ctx.beginPath();
        ctx.ellipse(6, -10, 3, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Розовые внутренние части ушей
        ctx.fillStyle = '#FFE4E1';
        ctx.beginPath();
        ctx.ellipse(-6, -10, 1.5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.ellipse(6, -10, 1.5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Глаза
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(-4, -3, 2, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(4, -3, 2, 0, Math.PI * 2);
        ctx.fill();
        
        // Блики в глазах
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(-3, -4, 1, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(5, -4, 1, 0, Math.PI * 2);
        ctx.fill();
        
        // Нос
        ctx.fillStyle = '#FFB6C1';
        ctx.beginPath();
        ctx.ellipse(0, 1, 2, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Рот
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 3, 3, 0.2, Math.PI - 0.2);
        ctx.stroke();
        
        ctx.restore();
    }

    getCellPosition() {
        return {
            x: Math.floor(this.x / GAME_CONFIG.cell.size),
            y: Math.floor(this.y / GAME_CONFIG.cell.size)
        };
    }
}

// Enemy class
class Enemy {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.direction = { x: 0, y: 1 };
        this.size = GAME_CONFIG.enemy.size;
        this.speed = GAME_CONFIG.enemy.speed;
        this.color = color;
        this.lastDirectionChange = 0;
    }

    update(maze, player) {
        // Простой ИИ: периодически меняем направление к игроку
        this.lastDirectionChange++;
        if (this.lastDirectionChange > 60) {
            this.lastDirectionChange = 0;
            
            const dx = player.x - this.x;
            const dy = player.y - this.y;
            
            if (Math.abs(dx) > Math.abs(dy)) {
                this.direction = { x: dx > 0 ? 1 : -1, y: 0 };
            } else {
                this.direction = { x: 0, y: dy > 0 ? 1 : -1 };
            }
        }

        // Движение
        const newX = this.x + this.direction.x * this.speed;
        const newY = this.y + this.direction.y * this.speed;
        
        const cellX = Math.floor(newX / GAME_CONFIG.cell.size);
        const cellY = Math.floor(newY / GAME_CONFIG.cell.size);
        
        if (!maze.isWall(cellX, cellY)) {
            this.x = newX;
            this.y = newY;
        } else {
            // Случайное направление при столкновении со стеной
            const directions = [
                { x: 1, y: 0 },
                { x: -1, y: 0 },
                { x: 0, y: 1 },
                { x: 0, y: -1 }
            ];
            this.direction = directions[Math.floor(Math.random() * directions.length)];
        }

        // Телепорт через границы
        if (this.x < 0) this.x = maze.width * GAME_CONFIG.cell.size;
        if (this.x > maze.width * GAME_CONFIG.cell.size) this.x = 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        // Рисуем злого человека
        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        
        // Тело
        ctx.beginPath();
        ctx.arc(0, 0, this.size/2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Злые глаза
        ctx.fillStyle = 'red';
        ctx.beginPath();
        ctx.arc(-3, -2, 2, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(3, -2, 2, 0, Math.PI * 2);
        ctx.fill();
        
        // Рот
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 2, 3, 0.8, Math.PI - 0.8);
        ctx.stroke();
        
        ctx.restore();
    }

    getCellPosition() {
        return {
            x: Math.floor(this.x / GAME_CONFIG.cell.size),
            y: Math.floor(this.y / GAME_CONFIG.cell.size)
        };
    }
}

// Main Game class
class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.gameState = new GameState();
        this.audioSystem = new AudioSystem();
        this.maze = new Maze(40, 26);
        this.player = new Player(400, 500);
        
        this.initializeGame();
        this.setupEventListeners();
    }

    initializeGame() {
        // Создаем коллектируемые монеты LMC
        this.gameState.collectibles = [];
        for (let y = 0; y < this.maze.height; y++) {
            for (let x = 0; x < this.maze.width; x++) {
                if (this.maze.isCollectible(x, y)) {
                    this.gameState.collectibles.push({
                        x: x * GAME_CONFIG.cell.size + GAME_CONFIG.cell.size/2,
                        y: y * GAME_CONFIG.cell.size + GAME_CONFIG.cell.size/2,
                        collected: false,
                        shimmer: Math.random() * Math.PI * 2
                    });
                }
            }
        }

        // Создаем врагов
        this.gameState.enemies = [
            new Enemy(380, 260, 'red'),
            new Enemy(420, 260, 'orange'),
            new Enemy(380, 280, 'pink'),
            new Enemy(420, 280, 'cyan')
        ];

        this.updateLivesDisplay();
        this.updateScore();
    }

    setupEventListeners() {
        // Кнопки интерфейса
        document.getElementById('start-btn').addEventListener('click', () => {
            this.startGame();
        });

        document.getElementById('restart-btn').addEventListener('click', () => {
            this.restartGame();
        });

        // Управление клавиатурой
        document.addEventListener('keydown', (e) => {
            this.gameState.keys[e.key] = true;
            
            if (this.gameState.gameRunning) {
                switch(e.key) {
                    case 'ArrowUp':
                        this.player.setDirection(0, -1);
                        e.preventDefault();
                        break;
                    case 'ArrowDown':
                        this.player.setDirection(0, 1);
                        e.preventDefault();
                        break;
                    case 'ArrowLeft':
                        this.player.setDirection(-1, 0);
                        e.preventDefault();
                        break;
                    case 'ArrowRight':
                        this.player.setDirection(1, 0);
                        e.preventDefault();
                        break;
                }
            }
        });

        document.addEventListener('keyup', (e) => {
            this.gameState.keys[e.key] = false;
        });
    }

    startGame() {
        document.getElementById('start-screen').classList.add('hidden');
        document.getElementById('game-screen').classList.remove('hidden');
        
        this.gameState.gameRunning = true;
        this.audioSystem.startBackgroundMusic();
        this.gameLoop();
    }

    restartGame() {
        this.gameState = new GameState();
        this.player = new Player(400, 500);
        this.initializeGame();
        
        document.getElementById('game-over-screen').classList.add('hidden');
        document.getElementById('game-screen').classList.remove('hidden');
        
        this.gameState.gameRunning = true;
        this.audioSystem.startBackgroundMusic();
        this.gameLoop();
    }

    gameLoop() {
        if (!this.gameState.gameRunning) return;

        this.update();
        this.draw();
        
        requestAnimationFrame(() => this.gameLoop());
    }

    update() {
        // Обновляем анимационный кадр
        this.gameState.animFrame += GAME_CONFIG.coin.animSpeed;
        
        // Обновляем игрока
        this.player.update(this.maze);
        
        // Обновляем врагов
        this.gameState.enemies.forEach(enemy => {
            enemy.update(this.maze, this.player);
        });

        // Проверяем коллизии с коллектируемыми предметами
        this.checkCollectibles();
        
        // Проверяем коллизии с врагами
        this.checkEnemyCollisions();
        
        // Проверяем условия победы/поражения
        this.checkWinCondition();
    }

    checkCollectibles() {
        const playerCell = this.player.getCellPosition();
        
        this.gameState.collectibles.forEach(collectible => {
            if (!collectible.collected) {
                const collectibleCell = {
                    x: Math.floor(collectible.x / GAME_CONFIG.cell.size),
                    y: Math.floor(collectible.y / GAME_CONFIG.cell.size)
                };
                
                if (playerCell.x === collectibleCell.x && playerCell.y === collectibleCell.y) {
                    collectible.collected = true;
                    this.gameState.score += GAME_CONFIG.pointsPerCollectible;
                    this.updateScore();
                    this.audioSystem.play('collect');
                }
            }
        });
    }

    checkEnemyCollisions() {
        this.gameState.enemies.forEach(enemy => {
            const distance = Math.sqrt(
                Math.pow(this.player.x - enemy.x, 2) + 
                Math.pow(this.player.y - enemy.y, 2)
            );
            
            if (distance < (this.player.size + enemy.size) / 2) {
                this.playerDied();
            }
        });
    }

    checkWinCondition() {
        const collectedCount = this.gameState.collectibles.filter(c => c.collected).length;
        if (collectedCount === this.gameState.collectibles.length) {
            this.gameWon();
        }
    }

    playerDied() {
        this.gameState.lives--;
        this.updateLivesDisplay();
        this.audioSystem.play('lose');
        
        if (this.gameState.lives <= 0) {
            this.gameOver();
        } else {
            // Респавн игрока
            this.player = new Player(400, 500);
        }
    }

    gameWon() {
        this.gameState.gameRunning = false;
        this.gameState.gameWon = true;
        this.audioSystem.stopBackgroundMusic();
        this.audioSystem.play('victory');
        this.showGameOverScreen('Супер! Вы отлично справились! Но пора возвращаться к работе и продавать продукцию! :)');
    }

    gameOver() {
        this.gameState.gameRunning = false;
        this.gameState.gameLost = true;
        this.audioSystem.stopBackgroundMusic();
        this.showGameOverScreen('Не расстраивайтесь, это всего лишь игра :)');
    }

    showGameOverScreen(message) {
        document.getElementById('game-screen').classList.add('hidden');
        document.getElementById('game-over-screen').classList.remove('hidden');
        document.getElementById('game-over-message').textContent = message;
        document.getElementById('final-score').textContent = `Собрано монет LMC: ${this.gameState.score} очков`;
        document.getElementById('game-over-title').textContent = this.gameState.gameWon ? '🥛 Молочная Победа! 🏆' : '🥛 Конец игры';
    }

    draw() {
        // Очищаем canvas с молочным градиентом
        const gradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        gradient.addColorStop(0, '#F5F5DC');
        gradient.addColorStop(1, '#E6F3FF');
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Рисуем лабиринт
        this.drawMaze();
        
        // Рисуем коллектируемые монеты LMC
        this.drawCollectibles();
        
        // Рисуем игрока
        this.player.draw(this.ctx);
        
        // Рисуем врагов
        this.gameState.enemies.forEach(enemy => {
            enemy.draw(this.ctx);
        });
    }

    drawMaze() {
        // Молочно-голубые стены лабиринта
        const wallGradient = this.ctx.createLinearGradient(0, 0, 20, 20);
        wallGradient.addColorStop(0, '#E6F3FF');
        wallGradient.addColorStop(1, '#B8E6FF');
        
        this.ctx.fillStyle = wallGradient;
        this.ctx.strokeStyle = '#87CEEB';
        this.ctx.lineWidth = 1;
        
        for (let y = 0; y < this.maze.height; y++) {
            for (let x = 0; x < this.maze.width; x++) {
                if (this.maze.isWall(x, y)) {
                    const px = x * GAME_CONFIG.cell.size;
                    const py = y * GAME_CONFIG.cell.size;
                    
                    this.ctx.fillRect(px, py, GAME_CONFIG.cell.size, GAME_CONFIG.cell.size);
                    this.ctx.strokeRect(px, py, GAME_CONFIG.cell.size, GAME_CONFIG.cell.size);
                }
            }
        }
    }

    drawCollectibles() {
        this.gameState.collectibles.forEach((collectible, index) => {
            if (!collectible.collected) {
                this.ctx.save();
                this.ctx.translate(collectible.x, collectible.y);
                
                // Анимация мерцания
                const shimmer = Math.sin(this.gameState.animFrame * 3 + collectible.shimmer) * 0.3 + 0.7;
                const scale = Math.sin(this.gameState.animFrame * 2 + index) * 0.1 + 1;
                
                this.ctx.scale(scale, scale);
                this.ctx.globalAlpha = shimmer;
                
                // Рисуем красивую молочную монету LMC
                const coinRadius = GAME_CONFIG.coin.size;
                
                // Внешнее золотое кольцо
                const outerGradient = this.ctx.createRadialGradient(0, 0, 0, 0, 0, coinRadius + 2);
                outerGradient.addColorStop(0, '#FFD700');
                outerGradient.addColorStop(0.7, '#FFA500');
                outerGradient.addColorStop(1, '#FF8C00');
                
                this.ctx.fillStyle = outerGradient;
                this.ctx.beginPath();
                this.ctx.arc(0, 0, coinRadius + 2, 0, Math.PI * 2);
                this.ctx.fill();
                
                // Основная монета
                const coinGradient = this.ctx.createRadialGradient(0, 0, 0, 0, 0, coinRadius);
                coinGradient.addColorStop(0, '#FFFDD0');
                coinGradient.addColorStop(0.3, '#FFF8DC');
                coinGradient.addColorStop(0.7, '#F5F5DC');
                coinGradient.addColorStop(1, '#FFD700');
                
                this.ctx.fillStyle = coinGradient;
                this.ctx.beginPath();
                this.ctx.arc(0, 0, coinRadius, 0, Math.PI * 2);
                this.ctx.fill();
                
                // Внутренний круг
                const innerGradient = this.ctx.createRadialGradient(0, 0, 0, 0, 0, coinRadius - 3);
                innerGradient.addColorStop(0, '#FFFFFF');
                innerGradient.addColorStop(1, '#FFF8DC');
                
                this.ctx.fillStyle = innerGradient;
                this.ctx.beginPath();
                this.ctx.arc(0, 0, coinRadius - 3, 0, Math.PI * 2);
                this.ctx.fill();
                
                // Надпись LMC
                this.ctx.fillStyle = '#8B4513';
                this.ctx.font = 'bold 10px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText('LMC', 0, 0);
                
                // Блики и эффекты
                this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
                this.ctx.beginPath();
                this.ctx.ellipse(-3, -3, 2, 4, -0.3, 0, Math.PI * 2);
                this.ctx.fill();
                
                this.ctx.strokeStyle = '#FFD700';
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.arc(0, 0, coinRadius, 0, Math.PI * 2);
                this.ctx.stroke();
                
                this.ctx.restore();
            }
        });
    }

    updateScore() {
        document.getElementById('score').textContent = this.gameState.score;
    }

    updateLivesDisplay() {
        const livesDisplay = document.getElementById('lives-display');
        livesDisplay.innerHTML = '';
        
        for (let i = 0; i < this.gameState.lives; i++) {
            const lifeIcon = document.createElement('div');
            lifeIcon.className = 'life-icon';
            livesDisplay.appendChild(lifeIcon);
        }
    }
}

// Инициализация игры при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    new Game();
});