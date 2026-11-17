# het Python-bestand. Flask is de webframework.

import os
from flask import Flask, jsonify, render_template, request, Response
from database import db_connect

app = Flask(__name__)


def connect(database):
    return db_connect(
        host=os.getenv('MYSQL_HOST', 'mariadb'),
        user=os.getenv('MYSQL_USER', 'root'),
        password=os.getenv('MYSQL_PASSWORD', ''),
        database=database,
    )

@app.route('/')
def index():
    return render_template('index.html')


@app.route('/sound/<name>')
def one_sound(name):
    db = connect('Sounds')   # de database 
    cursor = db.cursor() # maakt cursor
    cursor.execute(
        "SELECT `data`, `mime_type` FROM `Drumsounds` WHERE `name` = %s",
        (name,),
    )
    row = cursor.fetchone()
    cursor.close()
    db.close()

    if row is None:
        return Response("Sound not found", status=404)

    return Response(row[0], mimetype=row[1])


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
