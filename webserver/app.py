import os

import MySQLdb
from flask import Flask, jsonify, render_template
from database import db_connect

app = Flask(__name__)


def connect():
    # Gebruik de database-instellingen uit de omgeving.
    return db_connect(
        host=os.getenv('MYSQL_HOST', 'mariadb'),
        user=os.getenv('MYSQL_USER', 'root'),
        password=os.getenv('MYSQL_PASSWORD', ''),
        database=os.getenv('MYSQL_DATABASE', ''),
    )


db = connect()


def get_db():
    """Geeft een werkende verbinding terug en herstelt hem als hij weg is
    (bijvoorbeeld bij 'Server has gone away')."""
    global db
    if db is None:
        db = connect()
        return db
    try:
        db.ping()
    except MySQLdb.Error:
        db = connect()
    return db


@app.route('/', methods=['GET'])
def index():
    return render_template('index.html')


# GET blijft toegestaan zodat bestaande knoppen/links blijven werken.
# Let op: ook openen of verversen van /knop slaat hierdoor een klik op.
@app.route('/knop', methods=['GET', 'POST'])
def button_pressed():
    conn = get_db()
    if conn is None:
        return jsonify(status='error', message='Geen verbinding met de database'), 500

    cursor = None
    try:
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO `Event` (`description`) VALUES (%s)",
            ('button clicked',),
        )
        conn.commit()
        new_id = cursor.lastrowid
        print('Knopdruk opgeslagen')
        return jsonify(status='ok', event_id=new_id)
    except MySQLdb.Error:
        app.logger.exception('Databasefout bij het opslaan van een knopdruk')
        try:
            conn.rollback()
        except MySQLdb.Error:
            app.logger.exception('Terugdraaien van de transactie is mislukt')
        return jsonify(status='error', message='Knopdruk kon niet worden opgeslagen'), 500
    finally:
        if cursor is not None:
            try:
                cursor.close()
            except MySQLdb.Error:
                pass


@app.route('/knop-teller', methods=['GET'])
def button_count():
    conn = get_db()
    if conn is None:
        return 'Geen verbinding met de database', 500

    cursor = None
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT COUNT(*) FROM `Event` WHERE `description` = %s",
            ('button clicked',),
        )
        result = cursor.fetchone()
        # Sluit de leestransactie af zodat volgende verzoeken actuele data lezen.
        conn.commit()
        return f'Er is {result[0]} keer gedrukt'
    except MySQLdb.Error:
        app.logger.exception('Databasefout bij het ophalen van de teller')
        try:
            conn.rollback()
        except MySQLdb.Error:
            app.logger.exception('Terugdraaien van de transactie is mislukt')
        return 'Teller kon niet worden opgehaald', 500
    finally:
        if cursor is not None:
            try:
                cursor.close()
            except MySQLdb.Error:
                pass


if __name__ == '__main__':
    # Alleen bedoeld voor lokale ontwikkeling, niet voor productie.
    app.run(host='0.0.0.0', port=5000, debug=True, use_reloader=True)