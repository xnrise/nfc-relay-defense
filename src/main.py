from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import xgboost as xgb
import numpy as np
import os
import random
from datetime import datetime

app = FastAPI(title="NFC Transaction Simulator")

# Serve static files
app.mount("/static", StaticFiles(directory="static"), name="static")

model = xgb.XGBClassifier()
MODEL_FILE = "fraud_model.json"

# Load model on startup
@app.on_event("startup")
def load_model():
    if os.path.exists(MODEL_FILE):
        model.load_model(MODEL_FILE)
        print("Fraud detection model loaded.")
    else:
        print("Warning: fraud_model.json not found. Please run train_model.py first.")

@app.get("/")
async def read_index():
    return FileResponse('static/index.html')

@app.post("/api/simulate")
async def simulate_transaction(request: Request):
    if not os.path.exists(MODEL_FILE):
        raise HTTPException(status_code=500, detail="Model not trained yet.")
    
    body = await request.json()
    scenario = body.get('scenario', 'random')  # random, legitimate, relay_attack, borderline
    
    # Generate random transaction data
    amount = random.uniform(10, 200)
    transaction_time = random.randint(0, 23)  # Hour of day
    location_distance_km = random.uniform(0, 50)
    device_trust_score = random.uniform(0.3, 1.0)
    
    # Predict fraud
    features = np.array([[amount, transaction_time, location_distance_km, device_trust_score]])
    fraud_prob = model.predict_proba(features)[0][1]
    
    # Calculate RTT (Round Trip Time) - simulated based on fraud probability
    # Higher fraud probability = longer processing time (more checks)
    base_rtt = random.uniform(50, 150)  # Base processing time
    fraud_penalty = fraud_prob * 200  # Additional time for suspicious transactions
    rtt_ms = base_rtt + fraud_penalty
    
    # Override RTT based on scenario for demo purposes
    # For weighted random, use 6:2:1 ratio (approved:step_up:declined)
    if scenario == 'weighted_random':
        rand = random.random()
        if rand < 0.6667:  # 6/9 = 66.67% approved
            scenario = 'legitimate'
        elif rand < 0.8889:  # 2/9 = 22.22% step_up (0.6667 + 0.2222)
            scenario = 'borderline'
        else:  # 1/9 = 11.11% declined
            scenario = 'relay_attack'
    
    if scenario == 'legitimate':
        rtt_ms = random.uniform(50, 95)  # Force APPROVED
        # Also reduce fraud probability for legitimate transactions
        fraud_prob = min(fraud_prob, 0.3)
    elif scenario == 'relay_attack':
        rtt_ms = random.uniform(310, 450)  # Force DECLINED
    elif scenario == 'borderline':
        rtt_ms = random.uniform(150, 250)  # Force STEP_UP
    
    rtt_ms = round(rtt_ms, 1)
    
    # Categorize based on RTT
    # Fast (<100ms) = APPROVED (No relay attack)
    # Medium (100-300ms) = STEP_UP (Possible attack, requires biometric)
    # Slow (>300ms) = DECLINED (Relay attack detected)
    if rtt_ms < 100:
        status = "APPROVED"
        reason = "No Relay Attack Detected"
    elif rtt_ms < 300:
        status = "STEP_UP"
        reason = "Biometric Verification Required"
    else:
        status = "DECLINED"
        reason = "Relay Attack Detected"
    
    # Override if fraud probability is very high
    if fraud_prob > 0.8:
        status = "DECLINED"
        reason = "High Fraud Risk"
    
    result = {
        "timestamp": datetime.now().isoformat(),
        "amount": round(amount, 2),
        "location_distance_km": round(location_distance_km, 1),
        "device_trust_score": round(device_trust_score, 2),
        "fraud_probability": float(round(fraud_prob, 4)),
        "rtt_ms": rtt_ms,
        "status": status,
        "reason": reason
    }
    
    return result
