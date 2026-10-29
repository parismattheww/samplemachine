import os

import MySQLdb
from flask import Flask, render_template
from database import db_connect

app = Flask(__name__)

# Gebruik de database-instellingen uit de omgeving.
db = db_connect(
    host=os.getenv('MYSQL_HOST', 'mariadb'),
    user=os.getenv('MYSQL_USER', 'root'),
    password=os.getenv('MYSQL_PASSWORD', ''),
    database=os.getenv('MYSQL_DATABASE', ''),
)


@app.route('/', methods=['GET'])
def index():
    return render_template('index.html')


# GET blijft toegestaan zodat bestaande knoppen/links blijven werken.
# Let op: ook openen of verversen van /knop slaat hierdoor een klik op.
@app.route('/knop', methods=['GET', 'POST'])
def button_pressed():
    if db is None:
        return 'Geen verbinding met de database', 500

    cursor = None
    try:
        cursor = db.cursor()
        cursor.execute(
            "INSERT INTO `Event` (`description`) VALUES (%s)",
            ('button clicked',),
        )
        db.commit()
        print('Knopdruk opgeslagen')
        return 'Opgeslagen'
    except MySQLdb.Error:
        app.logger.exception('Databasefout bij het opslaan van een knopdruk')
        try:
            db.rollback()
        except MySQLdb.Error:
            app.logger.exception('Terugdraaien van de transactie is mislukt')
        return 'Knopdruk kon niet worden opgeslagen', 500
    finally:
        if cursor is not None:
            cursor.close()


@app.route('/knop-teller', methods=['GET'])
def button_count():
    if db is None:
        return 'Geen verbinding met de database', 500

    cursor = None
    try:
        cursor = db.cursor()
        cursor.execute(
            "SELECT COUNT(*) FROM `Event` WHERE `description` = %s",
            ('button clicked',),
        )
        result = cursor.fetchone()
        # Sluit de leestransactie af zodat volgende verzoeken actuele data lezen.
        db.commit()
        return f'Er is {result[0]} keer gedrukt'
    except MySQLdb.Error:
        app.logger.exception('Databasefout bij het ophalen van de teller')
        try:
            db.rollback()
        except MySQLdb.Error:
            app.logger.exception('Terugdraaien van de transactie is mislukt')
        return 'Teller kon niet worden opgehaald', 500
    finally:
        if cursor is not None:
            cursor.close()


if __name__ == '__main__':
    # Alleen bedoeld voor lokale ontwikkeling, niet voor productie.
    app.run(host='0.0.0.0', port=5000, debug=True, use_reloader=True)
