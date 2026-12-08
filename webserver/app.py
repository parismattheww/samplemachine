import os
import json
import time
from flask import Flask, jsonify, request, render_template
from werkzeug.utils import secure_filename
import mysql.connector

app = Flask(__name__)

SAMPLE_FOLDER = os.path.join(app.static_folder, 'samples')
os.makedirs(SAMPLE_FOLDER, exist_ok=True)


# XAMPP default: user "root" without a password. Change this if yours is different.
def get_db():
    return mysql.connector.connect(
        host='localhost',
        user='root',
        password='',
        database='sample_machine'
    )


@app.route('/')
def home():
    return render_template('index.html')


# List of all samples (for the library)
@app.route('/api/samples')
def list_samples():
    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute('SELECT id, name, file_name, bpm, key_name FROM samples ORDER BY name')
    samples = cursor.fetchall()
    cursor.close()
    db.close()
    return jsonify(samples)


# One sample with all its pads
@app.route('/api/samples/<int:sample_id>')
def get_sample(sample_id):
    db = get_db()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        'SELECT id, name, file_name, bpm, key_name, master_pitch FROM samples WHERE id = %s',
        (sample_id,)
    )
    sample = cursor.fetchone()

    if sample is None:
        cursor.close()
        db.close()
        return jsonify({'error': 'Sample not found'}), 404

    cursor.execute(
        'SELECT pad_name, start_time, pitch FROM sample_pads WHERE sample_id = %s',
        (sample_id,)
    )
    sample['pads'] = cursor.fetchall()

    cursor.close()
    db.close()
    return jsonify(sample)


# Insert or update the pads of a sample
def save_pads(cursor, sample_id, pads):
    for pad in pads:
        cursor.execute(
            '''
            INSERT INTO sample_pads (sample_id, pad_name, start_time, pitch)
            VALUES (%s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE start_time = VALUES(start_time), pitch = VALUES(pitch)
            ''',
            (sample_id, pad['pad_name'], pad['start_time'], pad['pitch'])
        )


# Add a NEW sample (mp3 + pads) to the library
@app.route('/api/samples', methods=['POST'])
def add_sample():
    file = request.files.get('file')
    name = request.form.get('name')
    if not file or not name:
        return jsonify({'error': 'A file and a name are required'}), 400

    # time in front of the name, so two files with the same name do not overwrite each other
    file_name = str(int(time.time())) + '_' + secure_filename(file.filename)
    file.save(os.path.join(SAMPLE_FOLDER, file_name))

    bpm = request.form.get('bpm', type=int)
    key_name = request.form.get('key_name')
    master_pitch = request.form.get('master_pitch', default=0, type=int)
    pads = json.loads(request.form.get('pads', '[]'))

    db = get_db()
    cursor = db.cursor()
    cursor.execute(
        'INSERT INTO samples (name, file_name, bpm, key_name, master_pitch) VALUES (%s, %s, %s, %s, %s)',
        (name, file_name, bpm, key_name, master_pitch)
    )
    sample_id = cursor.lastrowid
    save_pads(cursor, sample_id, pads)
    db.commit()
    cursor.close()
    db.close()

    return jsonify({'id': sample_id}), 201


# Update the pads of an existing sample
@app.route('/api/samples/<int:sample_id>/pads', methods=['PUT'])
def update_pads(sample_id):
    data = request.get_json()

    db = get_db()
    cursor = db.cursor()
    cursor.execute(
        'UPDATE samples SET master_pitch = %s WHERE id = %s',
        (data.get('master_pitch', 0), sample_id)
    )
    save_pads(cursor, sample_id, data['pads'])
    db.commit()
    cursor.close()
    db.close()

    return jsonify({'ok': True})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)