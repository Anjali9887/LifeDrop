from flask import Flask, request, jsonify, render_template, session
import sqlite3
import re
import os
from datetime import datetime, date, timedelta
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)

# DEMO SECRET KEY - CHANGE BEFORE DEPLOYMENT
app.secret_key = "change-this-to-a-private-secret-key"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE = os.path.join(BASE_DIR, "donors.db")

ADMIN_USERNAME = "admin"
ADMIN_PASSWORD = "admin123"


# =====================================
# DATABASE CONNECTION
# =====================================

def get_connection():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def create_tables():

    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS donors (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            age INTEGER NOT NULL,
            phone TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            blood_group TEXT NOT NULL,
            location TEXT NOT NULL,
            last_donation TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS emergency_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient TEXT NOT NULL,
            blood_group TEXT NOT NULL,
            hospital TEXT NOT NULL,
            location TEXT NOT NULL,
            contact TEXT NOT NULL DEFAULT '',
            units INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'Pending',
            is_sos INTEGER NOT NULL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)

    columns = [
        row["name"]
        for row in cursor.execute(
            "PRAGMA table_info(emergency_requests)"
        ).fetchall()
    ]

    if "contact" not in columns:
        cursor.execute("""
            ALTER TABLE emergency_requests
            ADD COLUMN contact TEXT NOT NULL DEFAULT ''
        """)

    if "status" not in columns:    
        cursor.execute("""
            ALTER TABLE emergency_requests
            ADD COLUMN status TEXT NOT NULL DEFAULT 'Pending'
        """)

    if "is_sos" not in columns:
        cursor.execute("""
            ALTER TABLE emergency_requests
            ADD COLUMN is_sos INTEGER NOT NULL DEFAULT 0
        """)

    conn.commit()
    conn.close()


# =====================================
# HELPER FUNCTIONS
# =====================================

VALID_BLOOD_GROUPS = [
    "A+", "A-", "B+", "B-",
    "O+", "O-", "AB+", "AB-"
]


def valid_phone(phone):
    return bool(re.fullmatch(r"[0-9]{10}", phone or ""))


def valid_blood_group(group):
    return group in VALID_BLOOD_GROUPS


def parse_donation_date(value):

    if not value:
        return None

    try:
        donation_date = datetime.strptime(
            value, "%Y-%m-%d"
        ).date()

        if donation_date > date.today():
            return False

        return donation_date

    except (ValueError, TypeError):
        return False


def donation_details(last_donation):

    if not last_donation:
        return {
            "next_eligible_date": "Eligible",
            "eligibility_status": "Eligible"
        }

    donation_date = parse_donation_date(last_donation)

    if donation_date is False:
        return {
            "next_eligible_date": "-",
            "eligibility_status": "Invalid donation date."
        }

    next_date = donation_date + timedelta(days=90)

    if date.today() >= next_date:
        status = "Eligible"
    else:
        status = "Not yet eligible"

    return {
        "next_eligible_date": next_date.isoformat(),
        "eligibility_status": status
    }


# =====================================
# LOGIN SESSION CHECK
# =====================================

def donor_logged_in():
    return "donor_id" in session


def admin_logged_in():
    return session.get("admin_logged_in") is True


# =====================================
# HOME PAGE
# =====================================

@app.route("/")
def home():
    return render_template("index.html")


# VIEW EMERGENCY REQUESTS PAGE
@app.route("/emergency-requests-page")
def emergency_requests_page():
    return render_template("emergency_requests.html")


# =====================================
# ADMIN LOGIN
# =====================================

@app.route("/admin-login", methods=["POST"])
def admin_login():

    data = request.get_json(silent=True) or {}

    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))

    if username != ADMIN_USERNAME or password != ADMIN_PASSWORD:
        return jsonify({
            "message": "Invalid admin username or password."
        }), 401

    session["admin_logged_in"] = True

    return jsonify({
        "message": "Admin login successful!"
    })


# =====================================
# ADMIN DASHBOARD
# =====================================

@app.route("/admin-dashboard", methods=["GET"])
def admin_dashboard():

    if not admin_logged_in():
        return jsonify({
            "message": "Admin login required."
        }), 401

    conn = get_connection()

    donors = conn.execute("""
        SELECT id, name, age, phone, blood_group,
               location, last_donation, created_at
        FROM donors
        ORDER BY id DESC
    """).fetchall()

    requests_list = conn.execute("""
        SELECT id, patient, blood_group, hospital,
               location, contact, units, status, created_at
        FROM emergency_requests
        ORDER BY id DESC
    """).fetchall()

    conn.close()

    return jsonify({
        "donors": [dict(row) for row in donors],
        "requests": [dict(row) for row in requests_list],
        "total_donors": len(donors),
        "total_requests": len(requests_list)
    })


# =====================================
# ADMIN UPDATE REQUEST STATUS
# =====================================

@app.route("/admin-request/<int:request_id>/status", methods=["POST"])
def admin_update_request_status(request_id):

    if not admin_logged_in():
        return jsonify({
            "message": "Admin login required."
        }), 401

    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip()

    if status not in ["Pending", "Completed"]:
        return jsonify({
            "message": "Invalid request status."
        }), 400

    conn = get_connection()

    cursor = conn.execute("""
        UPDATE emergency_requests
        SET status = ?
        WHERE id = ?
    """, (status, request_id))

    conn.commit()
    updated = cursor.rowcount
    conn.close()

    if updated == 0:
        return jsonify({
            "message": "Request not found."
        }), 404

    return jsonify({
        "message": "Request status updated successfully."
    })


# =====================================
# ADMIN DELETE DONOR
# =====================================

@app.route("/admin-donor/<int:donor_id>", methods=["DELETE"])
def admin_delete_donor(donor_id):

    if not admin_logged_in():
        return jsonify({
            "message": "Admin login required."
        }), 401

    conn = get_connection()

    cursor = conn.execute("""
        DELETE FROM donors
        WHERE id = ?
    """, (donor_id,))

    conn.commit()
    deleted = cursor.rowcount
    conn.close()

    if deleted == 0:
        return jsonify({
            "message": "Donor not found."
        }), 404

    return jsonify({
        "message": "Donor deleted successfully."
    })


# =====================================
# ADMIN LOGOUT
# =====================================

@app.route("/admin-logout", methods=["POST"])
def admin_logout():

    session.pop("admin_logged_in", None)

    return jsonify({
        "message": "Admin logged out successfully."
    })


# =====================================
# DONOR REGISTRATION
# =====================================

@app.route("/register", methods=["POST"])
def register():

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    phone = str(data.get("phone", "")).strip()
    password = str(data.get("password", ""))
    blood_group = str(data.get("blood_group", "")).strip()
    location = str(data.get("location", "")).strip()
    aadhaar = str(data.get("aadhaar", "")).strip()

    try:
        age = int(data.get("age", 0))
    except (ValueError, TypeError):
        return jsonify({
            "message": "Enter a valid age."
        }), 400

    last_donation = data.get("last_donation") or None

    if not name or not phone or not password:
        return jsonify({
            "message": "Please fill all required fields."
        }), 400

    if not valid_phone(phone):
        return jsonify({
            "message": "Enter a valid 10-digit phone number."
        }), 400

    if not re.fullmatch(r"[0-9]{12}", aadhaar):
        return jsonify({
            "message": "Enter a valid 12-digit test number."
        }), 400

    # Demo validation only. Aadhaar is not stored.
    # Use fictional test numbers, never real Aadhaar details.

    if age < 18 or age > 65:
        return jsonify({
            "message": "Age must be between 18 and 65 for this project."
        }), 400

    if len(password) < 8:
        return jsonify({
            "message": "Password must contain at least 8 characters."
        }), 400

    if not valid_blood_group(blood_group):
        return jsonify({
            "message": "Select a valid blood group."
        }), 400

    if not location:
        return jsonify({
            "message": "Enter your location."
        }), 400

    if last_donation:
        parsed_date = parse_donation_date(last_donation)

        if parsed_date is False:
            return jsonify({
                "message": "Enter a valid past donation date."
            }), 400

    password_hash = generate_password_hash(password)

    conn = get_connection()

    try:
        conn.execute("""
            INSERT INTO donors
            (name, age, phone, password_hash, blood_group,
             location, last_donation)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            name,
            age,
            phone,
            password_hash,
            blood_group,
            location,
            last_donation
        ))

        conn.commit()

        return jsonify({
            "message": "Registration successful! Please login."
        }), 201

    except sqlite3.IntegrityError:
        return jsonify({
            "message": "This phone number is already registered."
        }), 409

    finally:
        conn.close()


# =====================================
# DONOR LOGIN
# =====================================

@app.route("/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    phone = str(data.get("phone", "")).strip()
    password = str(data.get("password", ""))

    conn = get_connection()

    donor = conn.execute("""
        SELECT * FROM donors WHERE phone = ?
    """, (phone,)).fetchone()

    conn.close()

    if not donor or not check_password_hash(
        donor["password_hash"], password
    ):
        return jsonify({
            "message": "Invalid phone number or password."
        }), 401

    session["donor_id"] = donor["id"]

    return jsonify({
        "message": "Login successful!"
    })


# =====================================
# DONOR PROFILE
# =====================================

@app.route("/profile", methods=["GET"])
def profile():

    if not donor_logged_in():
        return jsonify({
            "message": "Please login first."
        }), 401

    conn = get_connection()

    donor = conn.execute("""
        SELECT id, name, age, phone, blood_group,
               location, last_donation
        FROM donors
        WHERE id = ?
    """, (session["donor_id"],)).fetchone()

    conn.close()

    if not donor:
        session.pop("donor_id", None)

        return jsonify({
            "message": "Donor not found."
        }), 404

    details = donation_details(donor["last_donation"])

    return jsonify({
        "name": donor["name"],
        "age": donor["age"],
        "phone": donor["phone"],
        "blood_group": donor["blood_group"],
        "location": donor["location"],
        "last_donation": donor["last_donation"],
        "next_eligible_date": details["next_eligible_date"],
        "eligibility_status": details["eligibility_status"]
    })


# =====================================
# UPDATE DONATION DATE
# =====================================

@app.route("/update-donation-date", methods=["POST"])
def update_donation_date():

    if not donor_logged_in():
        return jsonify({
            "message": "Please login first."
        }), 401

    data = request.get_json(silent=True) or {}
    last_donation = data.get("last_donation")

    parsed_date = parse_donation_date(last_donation)

    if not last_donation or parsed_date is False:
        return jsonify({
            "message": "Enter a valid past donation date."
        }), 400

    conn = get_connection()

    conn.execute("""
        UPDATE donors
        SET last_donation = ?
        WHERE id = ?
    """, (last_donation, session["donor_id"]))

    conn.commit()
    conn.close()

    return jsonify({
        "message": "Donation date updated successfully."
    })


# =====================================
# DONOR LOGOUT
# =====================================

@app.route("/logout", methods=["POST"])
def logout():

    session.pop("donor_id", None)

    return jsonify({
        "message": "Logged out successfully."
    })


# =====================================
# FIND DONORS
# =====================================

@app.route("/search-donors", methods=["GET"])
def search_donors():

    if not donor_logged_in():
        return jsonify({
            "message": "Please login first."
        }), 401

    blood_group = request.args.get("blood_group", "").strip()
    location = request.args.get("location", "").strip()

    if blood_group and not valid_blood_group(blood_group):
        return jsonify({
            "message": "Invalid blood group."
        }), 400

    conn = get_connection()

    query = """
        SELECT id, name, age, phone, blood_group,
               location, last_donation
        FROM donors
        WHERE 1 = 1
    """

    values = []

    if blood_group:
        query += " AND UPPER(TRIM(blood_group)) = UPPER(?)"
        values.append(blood_group)

    if location:
        query += " AND LOWER(TRIM(location)) LIKE LOWER(?)"
        values.append("%" + location + "%")

    donors = conn.execute(query, values).fetchall()
    conn.close()

    eligible_donors = []
    today = date.today()

    for donor in donors:

        last_donation = donor["last_donation"]

        if not last_donation:
            eligible_donors.append({
                "name": donor["name"],
                "age": donor["age"],
                "phone": donor["phone"],
                "blood_group": donor["blood_group"],
                "location": donor["location"]
            })
            continue

        donation_date = parse_donation_date(last_donation)

        if donation_date is False:
            continue

        next_date = donation_date + timedelta(days=90)

        if today >= next_date:
            eligible_donors.append({
                "name": donor["name"],
                "age": donor["age"],
                "phone": donor["phone"],
                "blood_group": donor["blood_group"],
                "location": donor["location"]
            })

    return jsonify({
        
        "donors": eligible_donors,
        "count": len(eligible_donors)
    })


# =====================================
# SUBMIT EMERGENCY REQUEST
# =====================================

@app.route("/emergency-request", methods=["POST"])
def emergency_request():

    data = request.get_json(silent=True) or {}

    patient = str(data.get("patient", "")).strip()
    blood_group = str(data.get("blood_group", "")).strip()
    hospital = str(data.get("hospital", "")).strip()
    location = str(data.get("location", "")).strip()
    contact = str(data.get("contact", "")).strip()
    is_sos = 1 if data.get("is_sos") is True else 0

    is_sos = 1 if data.get("is_sos") is True else 0

    try:
        units = int(data.get("units", 0))
    except (ValueError, TypeError):
        return jsonify({
            "message": "Enter valid units."
        }), 400

    if not all([patient, blood_group, hospital, location, contact]):
        return jsonify({
            "message": "Please fill all emergency request fields."
        }), 400

    if not valid_blood_group(blood_group):
        return jsonify({
            "message": "Invalid blood group."
        }), 400

    if not valid_phone(contact):
        return jsonify({
            "message": "Enter a valid contact number."
        }), 400

    if units < 1 or units > 20:
        return jsonify({
            "message": "Enter units between 1 and 20."
        }), 400

    conn = get_connection()

    try:
        conn.execute("""
            INSERT INTO emergency_requests
            (patient, blood_group, hospital, location, contact, units, is_sos)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            patient,
            blood_group,
            hospital,
            location,
            contact,
            units,
            is_sos
        ))

        conn.commit()

    finally:
        conn.close()

    return jsonify({
        "message": "Emergency request submitted successfully."
    }), 201



# =====================================
# VIEW EMERGENCY REQUESTS
# =====================================

@app.route("/emergency-requests", methods=["GET"])
def get_emergency_requests():

    conn = get_connection()

    requests_list = conn.execute("""
        SELECT id, patient, blood_group, hospital, 
               location, contact, units, is_sos, created_at
        FROM emergency_requests
        ORDER BY id DESC
    """).fetchall()

    conn.close()

    request_list = []

    for item in requests_list:
        request_list.append({
            "id": item["id"],
            "patient": item["patient"],
            "blood_group": item["blood_group"],
            "hospital": item["hospital"],
            "location": item["location"],
            "contact": item["contact"],
            "units": item["units"],
            "volume_ml": item["units"] * 350,
            "is_sos": bool(item["is_sos"]),
            "created_at": item["created_at"]
        })

    return jsonify({
        "requests": request_list
    })
    

# =====================================
# DELETE EMERGENCY REQUEST
# =====================================
@app.route("/emergency-request/<int:request_id>", methods=["DELETE"])
def delete_emergency_request(request_id):

    # Only admin can delete emergency requests
    if not admin_logged_in():
        return jsonify({
            "message": "Admin login required to delete requests."
        }), 401

    try:
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()

        cursor.execute(
            "SELECT id FROM emergency_requests WHERE id = ?",
            (request_id,)
        )

        request = cursor.fetchone()

        if not request:
            conn.close()
            return jsonify({
                "message": "Emergency request not found."
            }), 404

        cursor.execute(
            "DELETE FROM emergency_requests WHERE id = ?",
            (request_id,)
        )

        conn.commit()
        conn.close()

        return jsonify({
            "message": "Emergency request deleted successfully."
        }), 200

    except sqlite3.Error:
        return jsonify({
            "message": "Unable to delete emergency request."
        }), 500


# =====================================
# DATABASE INITIALIZATION
# =====================================

create_tables()


# =====================================
# RUN APPLICATION
# =====================================

if __name__ == "__main__":

    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000
    )