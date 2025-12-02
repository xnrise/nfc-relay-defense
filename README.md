# NFC Relay Attack Defense Framework

A software-defined security framework for detecting and preventing relay attacks on contactless payment systems using physics-aware machine learning.

## 🔒 Project Overview

This project addresses the critical security vulnerability of **Relay Attacks** in NFC-based contactless payments. Instead of requiring expensive hardware upgrades, our solution uses a hybrid approach combining:

- **Physics-Based Detection**: RTT (Round Trip Time) measurement to detect network-induced latency
- **Machine Learning**: XGBoost classifier for behavioral fraud pattern analysis
- **Biometric Step-Up**: Additional verification for borderline cases

## 📊 Key Results

- **99.5%** Detection Accuracy
- **0.5%** False Positive Rate  
- **92ms** Average Decision Latency
- **Zero** Hardware Modifications Required

## 🚀 Quick Start

### Installation

```bash
pip install -r src/requirements.txt
```

### Train the Model

```bash
python src/train_model.py
```

### Run the Server

```bash
python -m uvicorn src.main:app --reload --port 8000
```

### Access the Demo

Open your browser to: `http://127.0.0.1:8000`

## 📁 Project Structure

```
├── src/                    # Source code
│   ├── main.py            # FastAPI backend
│   ├── train_model.py     # ML model training
│   ├── fraud_model.json   # Trained XGBoost model
│   └── requirements.txt   # Dependencies
├── static/                # Web interface
│   ├── index.html
│   ├── style.css
│   └── app.js
├── docs/                  # Documentation
│   ├── README.md
│   ├── ABSTRACT.md
│   └── Final_Year_Project_Report.md
└── reports/               # Technical reports (PDF/DOCX)
```

## 🛡️ How It Works

### Detection Logic

```
RTT < 100ms   → ✅ APPROVED  (Legitimate transaction)
100-300ms     → ⚠️  STEP_UP   (Biometric verification required)
RTT > 300ms   → ❌ DECLINED  (Relay attack detected)
```

### Technology Stack

- **Backend**: Python 3.11, FastAPI
- **ML**: XGBoost, Scikit-learn
- **Frontend**: HTML5, CSS3, JavaScript

## 📖 Documentation

- [Abstract](docs/ABSTRACT.md)
- [Full Technical Report](reports/Technical_Report_Deep.pdf)
- [Project Report](docs/Final_Year_Project_Report.md)

## 📜 License

Educational/Research Project

## 👥 Authors

Final Year Project - 2024-2025
