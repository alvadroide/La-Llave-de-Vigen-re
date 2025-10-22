document.addEventListener('DOMContentLoaded', () => {
    
    // --- Referencias a elementos del DOM ---
    const scoreDisplay = document.getElementById('score');
    const timerDisplay = document.getElementById('timer');
    const ciphertextDisplay = document.getElementById('ciphertext');
    const keyLengthDisplay = document.getElementById('key-length');
    const keyGuessInput = document.getElementById('key-guess');
    const submitGuessButton = document.getElementById('submit-guess');
    const startGameButton = document.getElementById('start-game');
    const feedbackDisplay = document.getElementById('feedback');
    const highscoreList = document.getElementById('highscore-list');

    // --- Variables del estado del juego ---
    let currentScore = 0;
    let timeLeft = 30;
    let gameTimer;
    let gameInProgress = false;

    // --- Funciones de la API (Comunicación con Python) ---

    // 1. Pedir un nuevo desafío al backend
    async function fetchNewChallenge() {
        try {
            const response = await fetch('/api/new_challenge');
            const data = await response.json();
            
            ciphertextDisplay.textContent = data.ciphertext;
            keyLengthDisplay.textContent = data.key_length;
            
            // Limpiar para el nuevo desafío
            keyGuessInput.value = '';
            feedbackDisplay.textContent = '';
            keyGuessInput.disabled = false;
            submitGuessButton.disabled = false;
            keyGuessInput.focus();

        } catch (error) {
            console.error('Error al cargar desafío:', error);
            feedbackDisplay.textContent = 'Error de conexión con el servidor.';
        }
    }

    // 2. Enviar un intento (guess) al backend
    async function checkGuess() {
        if (!gameInProgress) return;

        const guess = keyGuessInput.value.toUpperCase();
        if (guess.length === 0) return;

        // Desactivar mientras comprobamos
        keyGuessInput.disabled = true;
        submitGuessButton.disabled = true;

        try {
            const response = await fetch('/api/check_guess', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ guess: guess })
            });
            const data = await response.json();

            if (data.correct) {
                handleCorrectGuess();
            } else {
                handleIncorrectGuess();
            }

        } catch (error) {
            console.error('Error al verificar:', error);
            keyGuessInput.disabled = false;
            submitGuessButton.disabled = false;
        }
    }

    // 3. Obtener y mostrar puntajes altos
    async function loadHighScores() {
        try {
            const response = await fetch('/api/get_highscores');
            const scores = await response.json();
            
            highscoreList.innerHTML = ''; // Limpiar lista
            if (scores.length === 0) {
                highscoreList.innerHTML = '<li>Aún no hay puntajes...</li>';
            } else {
                scores.forEach(score => {
                    const li = document.createElement('li');
                    li.textContent = `${score.player_name}: ${score.score} pts`;
                    highscoreList.appendChild(li);
                });
            }
        } catch (error) {
            console.error('Error al cargar puntajes:', error);
        }
    }

    // 4. Enviar puntaje al final
    async function submitHighScore(playerName, score) {
        try {
            await fetch('/api/submit_score', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ player_name: playerName, score: score })
            });
            // Recargar la lista de puntajes después de enviar
            loadHighScores(); 
        } catch (error) {
            console.error('Error al guardar puntaje:', error);
        }
    }

    // --- Lógica del Juego (Game Loop) ---

    function startGame() {
        currentScore = 0;
        timeLeft = 30; // Reiniciar tiempo (ej. 30 segundos)
        scoreDisplay.textContent = currentScore;
        timerDisplay.textContent = timeLeft;
        gameInProgress = true;
        
        startGameButton.style.display = 'none'; // Ocultar botón de inicio
        feedbackDisplay.textContent = '';
        
        // Iniciar el temporizador
        gameTimer = setInterval(updateTimer, 1000);
        
        // Pedir el primer desafío
        fetchNewChallenge();
        loadHighScores(); // Cargar puntajes al iniciar
    }

    function updateTimer() {
        timeLeft--;
        timerDisplay.textContent = timeLeft;
        
        if (timeLeft <= 0) {
            endGame();
        }
    }

    function endGame() {
        clearInterval(gameTimer); // Detener el reloj
        gameInProgress = false;
        
        feedbackDisplay.textContent = `¡Tiempo! Puntaje Final: ${currentScore}`;
        feedbackDisplay.className = 'correct';
        
        keyGuessInput.disabled = true;
        submitGuessButton.disabled = true;
        startGameButton.style.display = 'block'; // Mostrar botón de inicio
        startGameButton.textContent = 'Jugar de Nuevo';

        // Pedir nombre y guardar puntaje
        if (currentScore > 0) {
            const playerName = prompt('¡Buen puntaje! Ingresa tu nombre (3-10 chars):', 'HACKER') || 'HACKER';
            submitHighScore(playerName.substring(0, 10), currentScore);
        }
    }

    function handleCorrectGuess() {
        currentScore += 100; // Puntos por acertar
        timeLeft += 5; // Añadir 5 segundos (bono de velocidad)
        
        scoreDisplay.textContent = currentScore;
        timerDisplay.textContent = timeLeft;
        
        feedbackDisplay.textContent = '¡CLAVE CORRECTA!';
        feedbackDisplay.className = 'correct';

        // Cargar el siguiente desafío
        setTimeout(fetchNewChallenge, 500); // Pequeña pausa
    }

    function handleIncorrectGuess() {
        timeLeft -= 3; // Penalización de 3 segundos
        timerDisplay.textContent = timeLeft;
        
        feedbackDisplay.textContent = '¡CLAVE INCORRECTA!';
        feedbackDisplay.className = 'incorrect';

        // Aplicar la animación de "shake"
        keyGuessInput.classList.add('incorrect');
        setTimeout(() => {
            keyGuessInput.classList.remove('incorrect');
            keyGuessInput.disabled = false;
            submitGuessButton.disabled = false;
            keyGuessInput.focus();
        }, 500);
        
        if (timeLeft <= 0) {
            endGame();
        }
    }

    // --- Asignación de Eventos (Listeners) ---
    startGameButton.addEventListener('click', startGame);
    submitGuessButton.addEventListener('click', checkGuess);
    
    // Permitir enviar con "Enter"
    keyGuessInput.addEventListener('keyup', (e) => {
        if (e.key === 'Enter') {
            checkGuess();
        }
    });

    // Cargar puntajes al inicio
    loadHighScores();
});