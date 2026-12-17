from datetime import datetime, timedelta, timezone


def _register_fresh_student(client, email="fresh.planner@studybuddy.in"):
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Kavya S",
            "email": email,
            "password": "Password@123",
            "role": "student",
            "education_level": "College / University (UG / PG)",
            "course_goal": "B.Sc Computer Science",
            "preferred_language": "en",
        },
    )
    assert reg.status_code == 201
    token = reg.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_timetable_crud_gap_detection_and_upcoming_slot(client):
    headers = _register_fresh_student(client, "tt.student@studybuddy.in")

    s1 = client.post(
        "/api/timetable",
        headers=headers,
        json={
            "day": "Monday",
            "subject": "Mathematics",
            "start_time": "09:00",
            "end_time": "10:00",
            "note": "Room 102",
            "slot_type": "class",
            "color": "#2563EB",
        },
    )
    assert s1.status_code == 201
    slot_id = s1.get_json()["slot"]["id"]

    s2 = client.post(
        "/api/timetable",
        headers=headers,
        json={
            "day": "Monday",
            "subject": "Science",
            "start_time": "10:45",
            "end_time": "11:45",
            "note": "Lab 2",
            "slot_type": "class",
        },
    )
    assert s2.status_code == 201

    tt = client.get("/api/timetable?local_day=Monday&local_time=09:30", headers=headers)
    assert tt.status_code == 200
    body = tt.get_json()
    assert len(body["slots_by_day"]["Monday"]) == 2
    assert body["gaps_by_day"]["Monday"][0]["duration_minutes"] == 45
    assert body["in_progress_slot"]["subject"] == "Mathematics"
    assert body["next_upcoming_slot"]["subject"] == "Science"

    upd = client.put(
        f"/api/timetable/{slot_id}",
        headers=headers,
        json={
            "day": "Monday",
            "subject": "Mathematics",
            "start_time": "09:00",
            "end_time": "10:00",
            "note": "Room 205 Updated",
            "slot_type": "study",
        },
    )
    assert upd.status_code == 200
    assert upd.get_json()["slot"]["note"] == "Room 205 Updated"

    deleted = client.delete(f"/api/timetable/{slot_id}", headers=headers)
    assert deleted.status_code == 200


def test_notes_xp_break_unlock_scratchpad_and_zero_pending_badge(client):
    headers = _register_fresh_student(client, "notes.student@studybuddy.in")

    ov0 = client.get("/api/focus/overview", headers=headers).get_json()
    assert ov0["break_zone_unlocked"] is False
    assert ov0["profile"]["level_name"] == "Rookie"

    n1 = client.post(
        "/api/notes",
        headers=headers,
        json={"title": "Algebra HW", "subject": "Mathematics", "due_date": "2026-12-20", "priority": "urgent"},
    )
    assert n1.status_code == 201
    note_id = n1.get_json()["note"]["id"]

    done_resp = client.patch(
        f"/api/notes/{note_id}/status",
        headers=headers,
        json={"status": "done"},
    )
    assert done_resp.status_code == 200
    reward = done_resp.get_json()["reward"]
    assert reward["xp_awarded"] == 10
    assert reward["break_zone_unlocked"] is True
    unlocked_codes = {b["code"] for b in reward["newly_unlocked_badges"]}
    assert "zero_pending_notes" in unlocked_codes

    client.patch(f"/api/notes/{note_id}/status", headers=headers, json={"status": "pending"})
    repeat_done = client.patch(f"/api/notes/{note_id}/status", headers=headers, json={"status": "done"})
    assert repeat_done.get_json()["reward"]["xp_awarded"] == 0

    pad = client.put(
        "/api/notes/scratchpads/Mathematics",
        headers=headers,
        json={"content": "a^2 + b^2 = c^2"},
    )
    assert pad.status_code == 200

    notes_list = client.get("/api/notes", headers=headers).get_json()
    assert notes_list["scratchpads"]["Mathematics"] == "a^2 + b^2 = c^2"
    assert notes_list["subject_progress"][0]["percent"] == 100


def test_study_plan_generation_xp_daily_sweep_and_reschedule(client):
    headers = _register_fresh_student(client, "plan.student@studybuddy.in")
    today = datetime.now(timezone.utc).date()
    yesterday = today - timedelta(days=1)
    exam_day = today + timedelta(days=5)

    gen = client.post(
        "/api/study-plan/generate",
        headers=headers,
        json={
            "goal_title": "Board Prep",
            "start_date": yesterday.strftime("%Y-%m-%d"),
            "exam_date": exam_day.strftime("%Y-%m-%d"),
            "weekday_hours": 2.0,
            "weekend_hours": 4.0,
            "subjects": [
                {"subject": "Mathematics", "chapters": "Trigonometry, Quadratics", "difficulty": "Hard"},
                {"subject": "English", "chapters": "Grammar", "difficulty": "Easy"},
            ],
        },
    )
    assert gen.status_code == 201
    plan = gen.get_json()["plan"]
    tasks = plan["tasks"]
    assert len(tasks) >= 4
    assert any(t["is_revision"] for t in tasks)
    math_mins = sum(t["duration_minutes"] for t in tasks if t["subject"] == "Mathematics" and not t["is_revision"])
    eng_mins = sum(t["duration_minutes"] for t in tasks if t["subject"] == "English" and not t["is_revision"])
    assert math_mins > eng_mins

    today_str_val = today.strftime("%Y-%m-%d")
    today_tasks = [t for t in tasks if t["date"] == today_str_val]
    assert today_tasks
    total_gained = 0
    for task in today_tasks:
        r = client.patch(
            f"/api/study-plan/tasks/{task['id']}",
            headers=headers,
            json={"status": "done", "activity_date": today_str_val},
        )
        assert r.status_code == 200
        total_gained += r.get_json()["reward"]["xp_awarded"]
    assert total_gained == (len(today_tasks) * 20) + 50

    resched = client.post(
        "/api/study-plan/reschedule",
        headers=headers,
        json={"reference_date": today_str_val},
    )
    assert resched.status_code == 200
    assert resched.get_json()["rescheduled_count"] >= 1
    assert resched.get_json()["plan"]["summary"]["missed_tasks_count"] == 0

    first_task_id = tasks[0]["id"]
    timer_upd = client.patch(
        f"/api/study-plan/tasks/{first_task_id}/timer",
        headers=headers,
        json={"time_limit_minutes": 25},
    )
    assert timer_upd.status_code == 200
    assert timer_upd.get_json()["task"]["time_limit_minutes"] == 25


def test_pomodoro_focus_garden_and_mind_games_scores_and_rewards(client):
    headers = _register_fresh_student(client, "pomodoro.student@studybuddy.in")

    pomo = client.post(
        "/api/focus/pomodoro/complete",
        headers=headers,
        json={"duration_minutes": 25, "plant_type": "lotus", "subject": "Science", "focus_note": "Light chapter"},
    )
    assert pomo.status_code == 201
    reward = pomo.get_json()["reward"]
    assert reward["xp_awarded"] == 25
    assert reward["break_zone_unlocked"] is True
    assert any(b["code"] == "first_bloom" for b in reward["newly_unlocked_badges"])

    hs_2048 = client.post("/api/focus/games/highscore", headers=headers, json={"game_id": "2048", "score": 512})
    assert hs_2048.status_code == 200
    assert hs_2048.get_json()["best_score"] == 512

    rw_sudoku = client.post("/api/focus/games/reward", headers=headers, json={"game_id": "mini_sudoku", "score": 180, "xp_amount": 25})
    assert rw_sudoku.status_code == 200
    assert rw_sudoku.get_json()["reward"]["xp_awarded"] == 25

    rw_color = client.post("/api/focus/games/reward", headers=headers, json={"game_id": "color_match", "score": 140, "xp_amount": 15})
    assert rw_color.status_code == 200

    rw_echo = client.post("/api/focus/games/reward", headers=headers, json={"game_id": "pattern_echo", "score": 7, "xp_amount": 20})
    assert rw_echo.status_code == 200

    ov = client.get("/api/focus/overview", headers=headers).get_json()
    assert len(ov["focus_garden"]) == 1
    assert ov["game_high_scores"]["2048"] == 512
    assert ov["game_high_scores"]["mini_sudoku"] == 180
    assert ov["game_high_scores"]["color_match"] == 140
    assert ov["game_high_scores"]["pattern_echo"] == 7


def test_custom_subjects_crud_and_empty_onboarding(client):
    headers = _register_fresh_student(client, "custom.subjects@studybuddy.in")

    initial = client.get("/api/subjects", headers=headers)
    assert initial.status_code == 200
    assert initial.get_json()["subjects"] == []

    ov = client.get("/api/focus/overview", headers=headers).get_json()
    assert ov["subjects_count"] == 0
    assert ov["tasks_completed_count"] == 0

    created = client.post(
        "/api/subjects",
        headers=headers,
        json={"name": "Organic Chemistry", "color": "#059669", "icon": "🧬"},
    )
    assert created.status_code == 201
    subj_id = created.get_json()["subject"]["id"]
    assert created.get_json()["subject"]["icon"] == "🧬"

    dup = client.post(
        "/api/subjects",
        headers=headers,
        json={"name": "organic chemistry", "color": "#2563EB", "icon": "📚"},
    )
    assert dup.status_code == 409

    upd = client.put(
        f"/api/subjects/{subj_id}",
        headers=headers,
        json={"name": "Biochemistry", "color": "#7C3AED", "icon": "🔬"},
    )
    assert upd.status_code == 200
    assert upd.get_json()["subject"]["name"] == "Biochemistry"

    deleted = client.delete(f"/api/subjects/{subj_id}", headers=headers)
    assert deleted.status_code == 200
