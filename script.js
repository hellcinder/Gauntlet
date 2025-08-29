let gameState = {
    player: null,
    enemies: [],
    loki: null,
    exit: null,
    projectiles: [],
    treasures: [],
    walls: [],
    health: 100,
    maxHealth: 100,
    score: 0,
    level: 1,
    gameRunning: false,
    selectedCharacter: 'thor',
    exitMoveTimer: 0,
    nextExitMove: 0
};

const characters = {
    thor: { 
        health: 120, 
        speed: 3, 
        attackCooldown: 600, 
        damage: 40,
        projectileSpeed: 8,
        projectileClass: 'axe-throw'
    },
    zeus: { 
        health: 80, 
        speed: 3.5, 
        attackCooldown: 800, 
        damage: 60,
        projectileSpeed: 12,
        projectileClass: 'lightning'
    },
    hermes: { 
        health: 90, 
        speed: 5, 
        attackCooldown: 300, 
        damage: 25,
        projectileSpeed: 15,
        projectileClass: 'arrow'
    },
    agent: { 
        health: 100, 
        speed: 4, 
        attackCooldown: 150, 
        damage: 20,
        projectileSpeed: 18,
        projectileClass: 'bullet'
    }
};

const gameArea = document.getElementById('gameArea');
const keys = {};
let lastAttack = 0;

// Character selection
document.querySelectorAll('.character-card').forEach(card => {
    card.addEventListener('click', () => {
        document.querySelectorAll('.character-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        gameState.selectedCharacter = card.dataset.character;
    });
});

// Initialize with Thor selected
document.querySelector('[data-character="thor"]').classList.add('selected');

function createPlayer() {
    const player = document.createElement('div');
    player.className = `player ${gameState.selectedCharacter}`;
    player.style.left = '400px';
    player.style.top = '300px';
    gameArea.appendChild(player);
    
    const char = characters[gameState.selectedCharacter];
    gameState.health = char.health;
    gameState.maxHealth = char.health;
    updateUI();
    
    return player;
}

function createWalls() {
    gameState.walls = [];
    const wallConfigs = [
        {x: 100, y: 50, width: 200, height: 20},
        {x: 500, y: 100, width: 20, height: 150},
        {x: 200, y: 400, width: 150, height: 20},
        {x: 600, y: 300, width: 100, height: 20},
        {x: 50, y: 200, width: 20, height: 200}
    ];

    wallConfigs.forEach(config => {
        const wall = document.createElement('div');
        wall.className = 'wall';
        wall.style.left = config.x + 'px';
        wall.style.top = config.y + 'px';
        wall.style.width = config.width + 'px';
        wall.style.height = config.height + 'px';
        gameArea.appendChild(wall);
        gameState.walls.push({...config, element: wall});
    });
}

function createTreasures() {
    gameState.treasures = [];
    for (let i = 0; i < 8; i++) {
        let x, y, validPosition;
        do {
            x = Math.random() * 750 + 25;
            y = Math.random() * 550 + 25;
            validPosition = !gameState.walls.some(wall => 
                x < wall.x + wall.width && x + 20 > wall.x &&
                y < wall.y + wall.height && y + 20 > wall.y
            );
        } while (!validPosition);

        const treasure = document.createElement('div');
        treasure.className = 'treasure';
        treasure.style.left = x + 'px';
        treasure.style.top = y + 'px';
        gameArea.appendChild(treasure);
        gameState.treasures.push({x, y, element: treasure});
    }
}

function spawnLoki() {
    if (gameState.loki) return; // Only one Loki at a time
    
    let x, y, validPosition;
    do {
        x = Math.random() * 720 + 40;
        y = Math.random() * 520 + 40;
        validPosition = !gameState.walls.some(wall => 
            x < wall.x + wall.width && x + 40 > wall.x &&
            y < wall.y + wall.height && y + 40 > wall.y
        );
        // Don't spawn too close to player
        const playerRect = gameState.player.getBoundingClientRect();
        const gameRect = gameArea.getBoundingClientRect();
        const px = playerRect.left - gameRect.left;
        const py = playerRect.top - gameRect.top;
        if (Math.abs(x - px) < 150 && Math.abs(y - py) < 150) {
            validPosition = false;
        }
    } while (!validPosition);

    const loki = document.createElement('div');
    loki.className = 'loki';
    loki.style.left = x + 'px';
    loki.style.top = y + 'px';
    loki.textContent = '👹';
    gameArea.appendChild(loki);
    
    gameState.loki = {
        x, y, 
        element: loki, 
        health: 120 * gameState.level, // 6x normal enemy health
        maxHealth: 120 * gameState.level,
        lastMove: Date.now(),
        lurking: true,
        lurkTimer: Date.now() + Math.random() * 3000 + 2000
    };
}

function createExit() {
    let x, y, validPosition;
    do {
        x = Math.random() * 720 + 25;
        y = Math.random() * 520 + 25;
        validPosition = !gameState.walls.some(wall => 
            x < wall.x + wall.width && x + 50 > wall.x &&
            y < wall.y + wall.height && y + 50 > wall.y
        );
    } while (!validPosition);

    if (gameState.exit && gameState.exit.element) {
        gameState.exit.element.remove();
    }

    const exit = document.createElement('div');
    exit.className = 'exit';
    exit.style.left = x + 'px';
    exit.style.top = y + 'px';
    exit.textContent = '🚪';
    gameArea.appendChild(exit);
    
    gameState.exit = {x, y, element: exit};
    
    // Set next move time (5-15 seconds)
    gameState.nextExitMove = Date.now() + (Math.random() * 10000 + 5000);
}

function spawnEnemies() {
    const enemyCount = 3 + gameState.level;
    for (let i = gameState.enemies.length; i < enemyCount; i++) {
        let x, y, validPosition;
        do {
            x = Math.random() * 750 + 25;
            y = Math.random() * 550 + 25;
            validPosition = !gameState.walls.some(wall => 
                x < wall.x + wall.width && x + 25 > wall.x &&
                y < wall.y + wall.height && y + 25 > wall.y
            );
            // Don't spawn too close to player
            const playerRect = gameState.player.getBoundingClientRect();
            const gameRect = gameArea.getBoundingClientRect();
            const px = playerRect.left - gameRect.left;
            const py = playerRect.top - gameRect.top;
            if (Math.abs(x - px) < 100 && Math.abs(y - py) < 100) {
                validPosition = false;
            }
        } while (!validPosition);

        const enemy = document.createElement('div');
        enemy.className = 'enemy';
        enemy.style.left = x + 'px';
        enemy.style.top = y + 'px';
        gameArea.appendChild(enemy);
        gameState.enemies.push({
            x, y, 
            element: enemy, 
            health: 20 + gameState.level * 5,
            lastMove: Date.now()
        });
    }
    
    // Spawn Loki occasionally (33% chance per level)
    if (!gameState.loki && Math.random() < 0.33) {
        spawnLoki();
    }
}

function checkCollisions(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

function updatePlayer() {
    if (!gameState.player) return;

    const char = characters[gameState.selectedCharacter];
    const speed = char.speed;
    let dx = 0, dy = 0;

    if (keys['ArrowLeft'] || keys['a'] || keys['A']) dx = -speed;
    if (keys['ArrowRight'] || keys['d'] || keys['D']) dx = speed;
    if (keys['ArrowUp'] || keys['w'] || keys['W']) dy = -speed;
    if (keys['ArrowDown'] || keys['s'] || keys['S']) dy = speed;

    const rect = gameState.player.getBoundingClientRect();
    const gameRect = gameArea.getBoundingClientRect();
    let newX = rect.left - gameRect.left + dx;
    let newY = rect.top - gameRect.top + dy;

    // Boundary checks
    newX = Math.max(0, Math.min(770, newX));
    newY = Math.max(0, Math.min(570, newY));

    // Wall collision
    const playerRect = {x: newX, y: newY, width: 30, height: 30};
    const collision = gameState.walls.some(wall => checkCollisions(playerRect, wall));
    
    if (!collision) {
        gameState.player.style.left = newX + 'px';
        gameState.player.style.top = newY + 'px';
    }
}

function attack() {
    const now = Date.now();
    const char = characters[gameState.selectedCharacter];
    
    if (now - lastAttack < char.attackCooldown) return;
    lastAttack = now;

    const playerRect = gameState.player.getBoundingClientRect();
    const gameRect = gameArea.getBoundingClientRect();
    const playerX = playerRect.left - gameRect.left + 15;
    const playerY = playerRect.top - gameRect.top + 15;

    // Find nearest enemy (including Loki) for targeting
    let nearestEnemy = null;
    let minDistance = Infinity;
    
    gameState.enemies.forEach(enemy => {
        const distance = Math.sqrt((enemy.x - playerX) ** 2 + (enemy.y - playerY) ** 2);
        if (distance < minDistance) {
            minDistance = distance;
            nearestEnemy = enemy;
        }
    });

    // Check if Loki is closer
    if (gameState.loki) {
        const distance = Math.sqrt((gameState.loki.x - playerX) ** 2 + (gameState.loki.y - playerY) ** 2);
        if (distance < minDistance) {
            nearestEnemy = gameState.loki;
        }
    }

    if (nearestEnemy) {
        const projectile = document.createElement('div');
        projectile.className = `projectile ${char.projectileClass}`;
        
        const dx = nearestEnemy.x - playerX;
        const dy = nearestEnemy.y - playerY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const vx = (dx / distance) * char.projectileSpeed;
        const vy = (dy / distance) * char.projectileSpeed;

        projectile.style.left = playerX + 'px';
        projectile.style.top = playerY + 'px';
        
        // Rotate arrow to face direction
        if (char.projectileClass === 'arrow') {
            const angle = Math.atan2(dy, dx) * 180 / Math.PI;
            projectile.style.transform = `rotate(${angle}deg)`;
        }
        
        gameArea.appendChild(projectile);
        gameState.projectiles.push({
            element: projectile,
            x: playerX,
            y: playerY,
            vx, vy,
            damage: char.damage
        });
    }
}

function updateProjectiles() {
    gameState.projectiles = gameState.projectiles.filter(projectile => {
        projectile.x += projectile.vx;
        projectile.y += projectile.vy;
        
        projectile.element.style.left = projectile.x + 'px';
        projectile.element.style.top = projectile.y + 'px';

        // Check bounds
        if (projectile.x < 0 || projectile.x > 800 || projectile.y < 0 || projectile.y > 600) {
            projectile.element.remove();
            return false;
        }

        // Check wall collision
        const projRect = {x: projectile.x, y: projectile.y, width: 15, height: 15};
        const wallHit = gameState.walls.some(wall => checkCollisions(projRect, wall));
        if (wallHit) {
            projectile.element.remove();
            return false;
        }

        // Check enemy collision
        for (let i = 0; i < gameState.enemies.length; i++) {
            const enemy = gameState.enemies[i];
            const enemyRect = {x: enemy.x, y: enemy.y, width: 25, height: 25};
            
            if (checkCollisions(projRect, enemyRect)) {
                enemy.health -= projectile.damage;
                projectile.element.remove();
                
                if (enemy.health <= 0) {
                    enemy.element.remove();
                    gameState.enemies.splice(i, 1);
                    gameState.score += 100;
                    updateUI();
                }
                
                return false;
            }
        }

        // Check Loki collision
        if (gameState.loki) {
            const lokiRect = {x: gameState.loki.x, y: gameState.loki.y, width: 40, height: 40};
            
            if (checkCollisions(projRect, lokiRect)) {
                gameState.loki.health -= projectile.damage;
                projectile.element.remove();
                
                // Visual feedback for hitting Loki
                if (gameState.loki.element && gameState.loki.element.parentNode) {
                    gameState.loki.element.style.filter = 'brightness(1.5)';
                    setTimeout(() => {
                        if (gameState.loki && gameState.loki.element && gameState.loki.element.parentNode) {
                            gameState.loki.element.style.filter = 'none';
                        }
                    }, 200);
                }
                
                if (gameState.loki.health <= 0) {
                    gameState.loki.element.remove();
                    gameState.loki = null;
                    gameState.score += 1000; // Big bonus for killing Loki
                    updateUI();
                }
                
                return false;
            }
        }

        return true;
    });
}

function updateEnemies() {
    const now = Date.now();
    gameState.enemies.forEach(enemy => {
        if (now - enemy.lastMove > 100) {
            const playerRect = gameState.player.getBoundingClientRect();
            const gameRect = gameArea.getBoundingClientRect();
            const playerX = playerRect.left - gameRect.left + 15;
            const playerY = playerRect.top - gameRect.top + 15;
            
            const dx = playerX - enemy.x;
            const dy = playerY - enemy.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance > 0) {
                const speed = 1.5;
                enemy.x += (dx / distance) * speed;
                enemy.y += (dy / distance) * speed;
                
                // Boundary checks
                enemy.x = Math.max(0, Math.min(775, enemy.x));
                enemy.y = Math.max(0, Math.min(575, enemy.y));
                
                enemy.element.style.left = enemy.x + 'px';
                enemy.element.style.top = enemy.y + 'px';
            }
            
            enemy.lastMove = now;
        }

        // Check player collision
        const playerRect = gameState.player.getBoundingClientRect();
        const gameRect = gameArea.getBoundingClientRect();
        const playerPos = {
            x: playerRect.left - gameRect.left,
            y: playerRect.top - gameRect.top,
            width: 30,
            height: 30
        };
        const enemyRect = {x: enemy.x, y: enemy.y, width: 25, height: 25};
        
        if (checkCollisions(playerPos, enemyRect)) {
            gameState.health -= 0.5;
            updateUI();
            
            if (gameState.health <= 0) {
                gameOver();
            }
        }
    });
}

function updateLoki() {
    if (!gameState.loki) return;
    
    const now = Date.now();
    const loki = gameState.loki;
    
    // Loki lurks for a bit before becoming aggressive
    if (loki.lurking && now > loki.lurkTimer && loki.element && loki.element.parentNode) {
        loki.lurking = false;
        loki.element.style.animation = 'lokiPulse 0.5s infinite';
    }
    
    if (!loki.lurking && now - loki.lastMove > 80) {
        const playerRect = gameState.player.getBoundingClientRect();
        const gameRect = gameArea.getBoundingClientRect();
        const playerX = playerRect.left - gameRect.left + 15;
        const playerY = playerRect.top - gameRect.top + 15;
        
        const dx = playerX - loki.x;
        const dy = playerY - loki.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance > 0 && loki.element && loki.element.parentNode) {
            const speed = 2.2; // Faster than normal enemies
            loki.x += (dx / distance) * speed;
            loki.y += (dy / distance) * speed;
            
            // Boundary checks
            loki.x = Math.max(0, Math.min(760, loki.x));
            loki.y = Math.max(0, Math.min(560, loki.y));
            
            loki.element.style.left = loki.x + 'px';
            loki.element.style.top = loki.y + 'px';
        }
        
        loki.lastMove = now;
    }

    // Check player collision - Loki does more damage
    const playerRect = gameState.player.getBoundingClientRect();
    const gameRect = gameArea.getBoundingClientRect();
    const playerPos = {
        x: playerRect.left - gameRect.left,
        y: playerRect.top - gameRect.top,
        width: 30,
        height: 30
    };
    const lokiRect = {x: loki.x, y: loki.y, width: 40, height: 40};
    
    if (checkCollisions(playerPos, lokiRect)) {
        gameState.health -= 1.5; // 3x normal damage
        updateUI();
        
        if (gameState.health <= 0) {
            gameOver();
        }
    }
}

function updateExit() {
    const now = Date.now();
    
    // Move exit randomly at random intervals
    if (now > gameState.nextExitMove) {
        createExit();
    }
    
    // Check if player reached exit
    if (gameState.exit) {
        const playerRect = gameState.player.getBoundingClientRect();
        const gameRect = gameArea.getBoundingClientRect();
        const playerPos = {
            x: playerRect.left - gameRect.left,
            y: playerRect.top - gameRect.top,
            width: 30,
            height: 30
        };
        const exitRect = {x: gameState.exit.x, y: gameState.exit.y, width: 50, height: 50};
        
        if (checkCollisions(playerPos, exitRect)) {
            // Level complete!
            gameState.level++;
            gameState.score += 500;
            
            // Clear current enemies but keep Loki if alive
            gameState.enemies.forEach(enemy => enemy.element.remove());
            gameState.enemies = [];
            
            // Create new level
            createTreasures();
            spawnEnemies();
            createExit();
            updateUI();
        }
    }
}

function updateTreasures() {
    const playerRect = gameState.player.getBoundingClientRect();
    const gameRect = gameArea.getBoundingClientRect();
    const playerPos = {
        x: playerRect.left - gameRect.left,
        y: playerRect.top - gameRect.top,
        width: 30,
        height: 30
    };

    gameState.treasures = gameState.treasures.filter(treasure => {
        const treasureRect = {x: treasure.x, y: treasure.y, width: 20, height: 20};
        
        if (checkCollisions(playerPos, treasureRect)) {
            treasure.element.remove();
            gameState.score += 250;
            gameState.health = Math.min(gameState.maxHealth, gameState.health + 10);
            updateUI();
            return false;
        }
        return true;
    });
}

function updateUI() {
    const healthPercent = (gameState.health / gameState.maxHealth) * 100;
    document.getElementById('healthFill').style.width = healthPercent + '%';
    document.getElementById('score').textContent = gameState.score;
    document.getElementById('level').textContent = gameState.level;
}

function gameOver() {
    gameState.gameRunning = false;
    document.getElementById('finalScore').textContent = gameState.score;
    document.getElementById('gameOver').style.display = 'block';
}

function gameLoop() {
    if (!gameState.gameRunning) return;
    
    updatePlayer();
    updateProjectiles();
    updateEnemies();
    updateLoki();
    updateTreasures();
    updateExit();
    
    requestAnimationFrame(gameLoop);
}

function startGame() {
    // Clear game area
    gameArea.innerHTML = '';
    document.getElementById('gameOver').style.display = 'none';
    
    // Reset game state
    gameState = {
        ...gameState,
        enemies: [],
        loki: null,
        exit: null,
        projectiles: [],
        treasures: [],
        walls: [],
        health: 100,
        score: 0,
        level: 1,
        gameRunning: true,
        exitMoveTimer: 0,
        nextExitMove: 0
    };
    
    // Create game elements
    gameState.player = createPlayer();
    createWalls();
    createTreasures();
    createExit();
    spawnEnemies();
    
    gameLoop();
}

// Event listeners
document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        attack();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});