# Study Buddy (Web Application)

Smart bilingual (**English & தமிழ்**) learning and assessment web application for **Tamil Nadu State Board (Samacheer Kalvi) Classes 6–10** teachers and students.

## Tech Stack
- **Frontend:** React.js (Vite), React Router, Lucide Icons
- **Backend:** Python Flask, Flask-JWT-Extended, Bcrypt
- **Database:** MongoDB (`pymongo`)
- **AI / ML:** Scikit-learn (`RandomForestClassifier`, `DecisionTreeClassifier`, `KMeans`, `LinearRegression`, `StandardScaler`)

## Project Structure
- `web/` — React.js web application
- `server/` — Python Flask API, MongoDB integration, Scikit-learn analytics, and Samacheer Kalvi seed data

## Setup & Running Locally

### 1. Backend (`server/`)
```powershell
cd server
copy .env.example .env
# Edit .env with your MongoDB URI (local mongodb://localhost:27017/studybuddy or MongoDB Atlas)
.\.venv\Scripts\python.exe app.py
```
The Flask API runs on `http://localhost:5000` and automatically seeds the Tamil Nadu Classes 6–10 curriculum, bilingual sample question bank, tests, and demo accounts on first startup if `users` is empty.

### 2. Frontend (`web/`)
```powershell
cd web
npm.cmd run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://127.0.0.1:5000`.

## Demo Accounts
- **Teacher:** `teacher@studybuddy.in` / `Teacher@123`
- **Class 8 Student (English):** `ananya.class8@studybuddy.in` / `Student@123`
- **Class 8 Student (Tamil):** `karthik.class8@studybuddy.in` / `Student@123`
- **Class 10 Student:** `priya.class10@studybuddy.in` / `Student@123`

## Running Backend Tests
```powershell
.\server\.venv\Scripts\python.exe -m pytest server\tests -v
```
