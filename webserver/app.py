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

