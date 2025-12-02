import xgboost as xgb
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score
import json
import os

def generate_synthetic_data(n_samples=1000):
    np.random.seed(42)
    # Features: Amount, Time (hour), Distance from last transaction (km), Device Trust Score
    
    # Normal transactions
    n_normal = int(n_samples * 0.9)
    normal_data = pd.DataFrame({
        'amount': np.random.exponential(scale=50, size=n_normal),
        'time': np.random.randint(8, 22, size=n_normal), # Daytime
        'distance': np.random.exponential(scale=5, size=n_normal), # Close
        'device_trust': np.random.uniform(0.8, 1.0, size=n_normal), # High trust
        'is_fraud': 0
    })

    # Fraud transactions
    n_fraud = n_samples - n_normal
    fraud_data = pd.DataFrame({
        'amount': np.random.exponential(scale=200, size=n_fraud), # Higher amounts
        'time': np.random.randint(0, 24, size=n_fraud), # Any time
        'distance': np.random.exponential(scale=50, size=n_fraud), # Far away
        'device_trust': np.random.uniform(0.0, 0.6, size=n_fraud), # Low trust
        'is_fraud': 1
    })

    return pd.concat([normal_data, fraud_data]).sample(frac=1).reset_index(drop=True)

def train():
    print("Generating synthetic transaction data...")
    df = generate_synthetic_data()
    X = df.drop('is_fraud', axis=1)
    y = df['is_fraud']

    # Split data
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    # Train model
    print("Training XGBoost model...")
    model = xgb.XGBClassifier(use_label_encoder=False, eval_metric='logloss')
    model.fit(X_train, y_train)

    # Evaluate
    y_pred = model.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    print(f"Model Accuracy: {accuracy * 100:.2f}%")

    # Save model
    model.save_model("fraud_model.json")
    print("Model saved to fraud_model.json")

if __name__ == "__main__":
    train()
