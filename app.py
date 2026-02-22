"""
Flask Backend for Smart Station Material Upload
Stores PDF materials in SQLite database
"""

import os
import sqlite3
import logging
from datetime import datetime
from flask import Flask, render_template, request, redirect, url_for, send_from_directory, jsonify
from werkzeug.utils import secure_filename

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

# Configuration
UPLOAD_FOLDER = 'uploads'
DATABASE = 'materials.db'
ALLOWED_EXTENSIONS = {'pdf'}

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

# Print startup info
print("=" * 50)
print("Smart Station Material Upload System")
print("=" * 50)
print(f"Upload folder: {os.path.abspath(UPLOAD_FOLDER)}")
print(f"Database: {os.path.abspath(DATABASE)}")

# Create uploads folder if it doesn't exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Database initialization
def init_db():
    """Initialize SQLite database with materials table"""
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS materials (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            category TEXT NOT NULL,
            filename TEXT NOT NULL,
            file_path TEXT NOT NULL,
            file_size INTEGER,
            upload_date TEXT NOT NULL
        )
    ''')
    conn.commit()
    conn.close()

# Initialize database on startup
init_db()

def allowed_file(filename):
    """Check if the file extension is allowed"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def get_db_connection():
    """Get database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

@app.route('/')
def index():
    """Home page with upload form"""
    return render_template('upload_materials.html')

@app.route('/upload', methods=['POST'])
def upload_material():
    """Handle material upload"""
    try:
        # Get form data
        title = request.form.get('title', '')
        description = request.form.get('description', '')
        category = request.form.get('category', 'General')
        
        # Check if file is present
        if 'file' not in request.files:
            return jsonify({'success': False, 'message': 'No file selected'}), 400
        
        file = request.files['file']
        
        if file.filename == '':
            return jsonify({'success': False, 'message': 'No file selected'}), 400
        
        if file and allowed_file(file.filename):
            # Secure the filename and save
            filename = secure_filename(file.filename)
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            unique_filename = f"{timestamp}_{filename}"
            file_path = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
            file.save(file_path)
            
            # Get file size
            file_size = os.path.getsize(file_path)
            
            # Save to database
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute('''
                INSERT INTO materials (title, description, category, filename, file_path, file_size, upload_date)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', (title, description, category, unique_filename, file_path, file_size, datetime.now().strftime('%Y-%m-%d %H:%M:%S')))
            conn.commit()
            conn.close()
            
            return jsonify({
                'success': True, 
                'message': 'Material uploaded successfully!',
                'filename': unique_filename
            }), 200
        else:
            return jsonify({'success': False, 'message': 'Only PDF files are allowed'}), 400
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/materials')
def list_materials():
    """List all uploaded materials"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM materials ORDER BY upload_date DESC')
    materials = cursor.fetchall()
    conn.close()
    
    materials_list = []
    for material in materials:
        materials_list.append({
            'id': material['id'],
            'title': material['title'],
            'description': material['description'],
            'category': material['category'],
            'filename': material['filename'],
            'file_size': material['file_size'],
            'upload_date': material['upload_date']
        })
    
    return jsonify(materials_list)

@app.route('/download/<filename>')
def download_material(filename):
    """Download a specific material"""
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename, as_attachment=True)

@app.route('/delete/<int:material_id>', methods=['DELETE'])
def delete_material(material_id):
    """Delete a material"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Get file path first
        cursor.execute('SELECT file_path FROM materials WHERE id = ?', (material_id,))
        result = cursor.fetchone()
        
        if result:
            # Delete file from filesystem
            file_path = result['file_path']
            if os.path.exists(file_path):
                os.remove(file_path)
            
            # Delete from database
            cursor.execute('DELETE FROM materials WHERE id = ?', (material_id,))
            conn.commit()
            conn.close()
            
            return jsonify({'success': True, 'message': 'Material deleted successfully'}), 200
        else:
            conn.close()
            return jsonify({'success': False, 'message': 'Material not found'}), 404
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

if __name__ == '__main__':
    print("=" * 50)
    print("Smart Station Material Upload System")
    print("=" * 50)
    print("Server running at: http://localhost:5000")
    print("Upload page: http://localhost:5000/")
    print("Materials API: http://localhost:5000/materials")
    print("=" * 50)
    app.run(debug=True, port=5000)
