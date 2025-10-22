import random
from flask import Flask, render_template, jsonify, request
from flask_sqlalchemy import SQLAlchemy

# --- Configuración Inicial ---
app = Flask(__name__)
# Configura la base de datos SQLite dentro de la carpeta 'instance'
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///game.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

# --- Modelo de la Base de Datos (BBDD) ---
# Esta será nuestra tabla de puntajes altos
class HighScore(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    player_name = db.Column(db.String(50), nullable=False)
    score = db.Column(db.Integer, nullable=False)

# --- Lógica del Cifrado Vigenère ---
# (La mantendremos simple para el juego)
def vigenere_encrypt(plain_text, key):
    encrypted_text = ""
    key_index = 0
    for char in plain_text.upper():
        if 'A' <= char <= 'Z':
            key_char = key[key_index % len(key)].upper()
            key_shift = ord(key_char) - ord('A')
            
            new_char_ord = ord(char) + key_shift
            if new_char_ord > ord('Z'):
                new_char_ord -= 26
                
            encrypted_text += chr(new_char_ord)
            key_index += 1
        else:
            encrypted_text += char # Mantener espacios, etc.
    return encrypted_text

# --- Desafíos del Juego ---
# Una lista de palabras y claves para el juego
# En un juego real, esto podría venir de otra BBDD
GAME_LEVELS = [
    {"plaintext": "HOLA MUNDO", "key": "KEY"},
    {"plaintext": "ATAQUE AL AMANECER", "key": "SOL"},
    {"plaintext": "SECRETO", "key": "PYTHON"},
    {"plaintext": "VICTORIA", "key": "CIFRADO"},
    {"plaintext": "NIVEL SUPERADO", "key": "JUEGO"},
]

# --- Rutas de la API del Juego (Endpoints) ---

@app.route('/')
def index():
    """ Sirve la página principal del juego (index.html) """
    return render_template('index.html')

@app.route('/api/new_challenge', methods=['GET'])
def get_challenge():
    """ 
    Endpoint para que el frontend pida un nuevo desafío.
    Devolvemos solo el texto cifrado y la longitud de la clave (la pista).
    """
    # Elegimos un nivel al azar
    level = random.choice(GAME_LEVELS)
    
    plaintext = level["plaintext"]
    key = level["key"]
    
    ciphertext = vigenere_encrypt(plaintext, key)
    
    # Guardamos la respuesta correcta en la sesión del servidor (¡secreto!)
    # (Usaremos una variable global simple por ahora, pero una sesión es mejor)
    global server_side_key
    server_side_key = key
    
    return jsonify({
        "ciphertext": ciphertext,
        "key_length": len(key) # La pista que le damos al jugador
    })

@app.route('/api/check_guess', methods=['POST'])
def check_guess():
    """
    Endpoint que recibe el intento (guess) del jugador y lo valida.
    """
    data = request.json
    player_guess = data.get('guess', '').upper()
    
    # Compara el intento del jugador con la clave secreta guardada
    if player_guess == server_side_key:
        return jsonify({"correct": True})
    else:
        return jsonify({"correct": False})

@app.route('/api/get_highscores', methods=['GET'])
def get_highscores():
    """ Obtiene los 10 puntajes más altos de la BBDD """
    scores = HighScore.query.order_by(HighScore.score.desc()).limit(10).all()
    return jsonify([
        {"player_name": s.player_name, "score": s.score} for s in scores
    ])

@app.route('/api/submit_score', methods=['POST'])
def submit_score():
    """ Guarda un nuevo puntaje en la BBDD """
    data = request.json
    player_name = data.get('player_name', 'HackerAnónimo')
    score = data.get('score', 0)
    
    new_score = HighScore(player_name=player_name, score=score)
    db.session.add(new_score)
    db.session.commit()
    
    return jsonify({"success": True, "message": "Puntaje guardado"})

# --- Inicialización ---
# Esto crea la base de datos (el archivo game.db) si no existe
with app.app_context():
    db.create_all()

if __name__ == '__main__':
    # (Global simple para este demo, en producción usa 'flask run')
    server_side_key = "" 
    app.run(debug=True)