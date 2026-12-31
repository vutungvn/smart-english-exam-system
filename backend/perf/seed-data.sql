-- Dữ liệu lớn để đo hiệu năng: 1.000 học viên, 40 đề, 20.000 lượt làm bài, hơn 1 triệu câu trả lời
-- trải đều 180 ngày. perf/setup.ts chạy tệp này trên database smart_exam_perf vừa tạo, từng bước
-- (@step) một. "Ngẫu nhiên" lấy từ hàm băm nên mỗi lần chạy ra cùng một phân bố.

-- @step Hàm phụ trợ, cấu trúc đề
-- Số trong [0, 1) cố định theo chuỗi
CREATE FUNCTION pg_temp.h(text) RETURNS float8 LANGUAGE sql IMMUTABLE PARALLEL SAFE AS
$$ SELECT (hashtext($1)::bigint & 2147483647) / 2147483648.0 $$;
-- UUID cố định theo loại và số thứ tự, để k6 biết trước id học viên và các bước sau khỏi phải tra
CREATE FUNCTION pg_temp.uid(kind int, n bigint) RETURNS uuid LANGUAGE sql IMMUTABLE PARALLEL SAFE AS
$$ SELECT (lpad(to_hex(kind), 8, '0') || '-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid $$;

-- Số câu từng Part đúng cấu trúc đề TOEIC; group_size > 1: câu theo nhóm
CREATE TEMP TABLE part_rules (
  skill skill, part smallint, questions int, group_size int, options int, max_score numeric, ord int
);
INSERT INTO part_rules VALUES
  ('LISTENING', 1, 6, 1, 4, NULL, 1),  ('LISTENING', 2, 25, 1, 3, NULL, 2),
  ('LISTENING', 3, 39, 3, 4, NULL, 3), ('LISTENING', 4, 30, 3, 4, NULL, 4),
  ('READING', 5, 30, 1, 4, NULL, 5),   ('READING', 6, 16, 4, 4, NULL, 6),
  ('READING', 7, 54, 3, 4, NULL, 7),
  ('SPEAKING', 1, 2, 1, 0, 3, 8),      ('SPEAKING', 2, 2, 1, 0, 3, 9),
  ('SPEAKING', 3, 3, 1, 0, 3, 10),     ('SPEAKING', 4, 3, 3, 0, 3, 11),
  ('SPEAKING', 5, 1, 1, 0, 5, 12),     ('WRITING', 1, 5, 1, 0, 3, 13),
  ('WRITING', 2, 2, 1, 0, 4, 14),      ('WRITING', 3, 1, 1, 0, 5, 15);

-- Vị trí từng câu trong đề: LR 1–200, SW 1–19
CREATE TEMP TABLE layout AS
SELECT r.*, i, r.skill IN ('LISTENING', 'READING') AS lr,
       (row_number() OVER (PARTITION BY r.skill IN ('LISTENING', 'READING') ORDER BY r.ord, i))::int AS pos
FROM part_rules r, generate_series(1, r.questions) AS i;

-- @step Người dùng
-- Không tạo mật khẩu (gắn google_id giả): tài khoản đo chỉ dùng qua token tự ký
INSERT INTO users (id, role_id, email, google_id, full_name, status, email_verified_at, terms_accepted_at,
                   last_login_at, created_at)
SELECT pg_temp.uid(1, n), (SELECT id FROM roles WHERE code = CASE WHEN n > 1000 THEN 'TEACHER' ELSE 'STUDENT' END),
       'perf' || n || '@example.com', 'perf-' || n,
       (ARRAY['Nguyễn','Trần','Lê','Phạm','Hoàng','Vũ','Đặng','Bùi'])[1 + n % 8] || ' ' ||
       (ARRAY['Minh','Thu','Quang','Ngọc','Hải','Thanh'])[1 + n / 8 % 6] || ' ' ||
       (ARRAY['Anh','Bình','Châu','Dũng','Hà','Linh','Nam'])[1 + n / 48 % 7] || ' ' || n,
       'ACTIVE', now(), now(), now() - pg_temp.h('login' || n) * interval '30 days',
       now() - (180 + pg_temp.h('user' || n) * 60) * interval '1 day'
FROM generate_series(1, 1020) AS n;
INSERT INTO students (user_id, target_score, voice_consent_at)
SELECT pg_temp.uid(1, n), 500 + n % 9 * 50, now() FROM generate_series(1, 1000) AS n;
INSERT INTO teachers (user_id, organization, specialization, is_approved)
SELECT pg_temp.uid(1, n), 'Trung tâm đo hiệu năng', 'TOEIC', true FROM generate_series(1001, 1020) AS n;

-- @step Ngân hàng câu hỏi (30 đề LR, 10 đề SW, mỗi đề một bộ câu riêng)
CREATE TEMP TABLE items AS
SELECT e, l.*, e * 1000 + l.pos AS n,
       CASE WHEN l.group_size > 1 THEN e * 1000 + l.pos - (l.i - 1) % l.group_size END AS g,
       t.id AS topic_id, pg_temp.uid(1, 1001 + e % 20) AS author_id
FROM generate_series(1, 40) AS e
JOIN layout l ON l.lr = (e <= 30)
CROSS JOIN LATERAL (
  SELECT id FROM topics WHERE skill = l.skill AND l.part = ANY (parts)
  ORDER BY hashtext(name || e || (l.pos / 4)) LIMIT 1
) t;

INSERT INTO question_groups (id, topic_id, author_id, skill, part, passage, transcript, status)
SELECT pg_temp.uid(2, g), topic_id, author_id, skill, part,
       CASE WHEN skill <> 'LISTENING' THEN body END, CASE WHEN skill = 'LISTENING' THEN body END, 'ACTIVE'
FROM items, LATERAL (SELECT repeat('The quarterly meeting of team ' || g || ' has been moved to Friday. ', 12) AS body) b
WHERE g = n;

INSERT INTO questions (id, topic_id, author_id, group_id, order_in_group, code, type, skill, part,
                       difficulty, content, explanation, response_seconds, status, created_at)
SELECT pg_temp.uid(3, n), topic_id, author_id, pg_temp.uid(2, g),
       CASE WHEN g IS NOT NULL THEN n - g + 1 END, 'PERF-' || n,
       (CASE WHEN lr THEN 'SINGLE_CHOICE' WHEN skill = 'SPEAKING' THEN 'SPOKEN_RESPONSE' ELSE 'WRITTEN_RESPONSE' END)::question_type,
       skill, part, (ARRAY['EASY','MEDIUM','HARD']::difficulty[])[1 + floor(pg_temp.h('d' || n) * 3)::int],
       'What does the speaker suggest about ' ||
         (ARRAY['the budget','the delivery','the contract','the training','the schedule'])[1 + n % 5] ||
         ' number ' || n || '?',
       CASE WHEN lr THEN 'Đáp án đúng vì đoạn văn nêu rõ thông tin số ' || n || '. Các phương án khác không được nhắc tới.' END,
       CASE WHEN skill = 'SPEAKING' THEN 45 END, 'ACTIVE', now() - interval '200 days'
FROM items;

-- Phương án đúng của câu n là số 1 + n % options: bước sinh câu trả lời tính lại được, khỏi phải tra
INSERT INTO question_options (id, question_id, label, content, is_correct, order_index)
SELECT pg_temp.uid(4, n * 10 + o), pg_temp.uid(3, n), substr('ABCD', o, 1), 'Option ' || o || ' of ' || n,
       o = 1 + n % options, o - 1
FROM items, generate_series(1, options) AS o;

INSERT INTO exams (id, author_id, subject_id, title, scoring_scale, duration_minutes, status, published_at, created_at)
SELECT pg_temp.uid(5, e), pg_temp.uid(1, 1001 + e % 20), (SELECT id FROM subjects WHERE code = 'TOEIC'),
       CASE WHEN e <= 30 THEN 'Đề TOEIC LR số ' || e ELSE 'Đề TOEIC SW số ' || e - 30 END,
       (CASE WHEN e <= 30 THEN 'TOEIC_990' ELSE 'TOEIC_SW' END)::scoring_scale,
       CASE WHEN e <= 30 THEN 120 ELSE 80 END, 'PUBLISHED', now() - (190 - e) * interval '1 day', now() - interval '200 days'
FROM generate_series(1, 40) AS e;
INSERT INTO exam_sections (id, exam_id, skill, part, order_index)
SELECT DISTINCT pg_temp.uid(6, e * 100 + ord), pg_temp.uid(5, e), skill, part, ord FROM items;
INSERT INTO exam_questions (id, section_id, question_id, order_index)
SELECT pg_temp.uid(7, n), pg_temp.uid(6, e * 100 + ord), pg_temp.uid(3, n), i FROM items;

-- @step Lượt làm bài (20% cả đề LR, 10% cả đề SW, 70% luyện một Part)
CREATE TEMP TABLE att AS
SELECT a.*, r.ord, r.questions,
       now() - (0.1 + pg_temp.h('t' || a.k) * 180) * interval '1 day' AS started_at,
       -- Năng lực của học viên, cộng tiến bộ nhỏ theo thời gian
       0.35 + 0.45 * pg_temp.h('ability' || a.student) + 0.1 * (1 - pg_temp.h('t' || a.k)) AS ability
FROM (
  SELECT k, gen_random_uuid() AS id,
         -- Lệch về phía học viên chăm: người làm nhiều nhất khoảng vài trăm lượt
         1 + floor(1000 * power(pg_temp.h('s' || k), 1.6))::int AS student,
         CASE WHEN k % 10 < 2 THEN 'LR' WHEN k % 10 = 2 THEN 'SW' ELSE 'PART' END AS kind,
         CASE WHEN k % 10 = 2 THEN 31 + floor(pg_temp.h('e' || k) * 10)::int
              ELSE 1 + floor(pg_temp.h('e' || k) * 30)::int END AS exam
  FROM generate_series(1, 20000) AS k
) a
LEFT JOIN part_rules r ON a.kind = 'PART' AND r.ord = 1 + a.k / 10 % 7;

INSERT INTO exam_attempts (id, student_id, exam_id, mode, section_id, status, started_at, expires_at, submitted_at)
SELECT id, pg_temp.uid(1, student), pg_temp.uid(5, exam),
       (CASE WHEN ord IS NULL THEN 'FULL' ELSE 'PART' END)::attempt_mode,
       CASE WHEN ord IS NOT NULL THEN pg_temp.uid(6, exam * 100 + ord) END,
       (CASE WHEN k % 33 = 0 THEN 'CANCELLED' ELSE 'SUBMITTED' END)::attempt_status, started_at,
       CASE WHEN ord IS NULL THEN started_at + interval '120 minutes' END,
       CASE WHEN k % 33 <> 0 THEN started_at + (0.5 + 0.5 * pg_temp.h('len' || k)) *
         (CASE WHEN ord IS NULL THEN 110 ELSE questions * 0.8 END) * interval '1 minute' END
FROM att;

-- @step Câu trả lời (khoảng 8% câu bỏ trống)
INSERT INTO attempt_answers (attempt_id, exam_question_id, selected_option_id, text_answer,
                             audio_deleted_at, is_correct, is_flagged, answered_at, updated_at)
SELECT a.id, pg_temp.uid(7, q.n),
       CASE WHEN l.lr THEN pg_temp.uid(4, q.n * 10 + 1 +
         CASE WHEN q.ok THEN q.n % l.options ELSE (q.n + 1) % l.options END) END,
       CASE WHEN l.skill = 'WRITING' THEN repeat('I would like to explain my opinion about this topic. ', 6) END,
       CASE WHEN l.skill = 'SPEAKING' THEN a.started_at + interval '31 days' END,
       CASE WHEN l.lr AND a.k % 33 <> 0 THEN q.ok END, q.h > 0.97, a.started_at + l.pos * interval '20 seconds',
       a.started_at + interval '2 hours'
FROM att a
JOIN layout l ON l.lr = (a.exam <= 30) AND (a.ord IS NULL OR a.ord = l.ord)
CROSS JOIN LATERAL (
  SELECT a.exam * 1000 + l.pos AS n, pg_temp.h(a.k || '-' || l.pos) AS h,
         pg_temp.h(a.k || 'x' || l.pos) < a.ability AS ok
) q
WHERE q.h > 0.08;

-- @step Phiếu chấm Speaking, Writing
INSERT INTO answer_assessments (attempt_answer_id, status, score, max_score, criteria, feedback, model,
                                tries, graded_at, created_at, updated_at)
SELECT aa.id, 'DONE', round(l.max_score * (0.4 + 0.6 * pg_temp.h(aa.id::text))::numeric), l.max_score,
       jsonb_build_object('grammar', 3, 'vocabulary', 3, 'coherence', 4, 'task', 3),
       repeat('Bài làm đủ ý, cần chú ý thì của động từ. ', 5), 'fake', 1,
       ea.submitted_at + interval '1 minute', ea.submitted_at, ea.submitted_at + interval '1 minute'
FROM att a
JOIN exam_attempts ea ON ea.id = a.id AND ea.status = 'SUBMITTED'
JOIN attempt_answers aa ON aa.attempt_id = a.id
JOIN layout l ON NOT l.lr AND aa.exam_question_id = pg_temp.uid(7, a.exam * 1000 + l.pos)
WHERE a.kind = 'SW';
-- Một phần nhỏ học viên yêu cầu chấm lại, giáo viên đã chấm quá nửa
UPDATE attempt_answers SET review_requested_at = answered_at + interval '1 day'
WHERE id IN (SELECT attempt_answer_id FROM answer_assessments ORDER BY hashtext(id::text) LIMIT 500);
INSERT INTO answer_assessments (attempt_answer_id, grader, status, score, max_score, criteria,
                                reviewed_by, graded_at, created_at, updated_at)
SELECT x.attempt_answer_id, 'TEACHER', 'DONE', greatest(0, x.score - 1), x.max_score, x.criteria,
       pg_temp.uid(1, 1001), x.graded_at + interval '2 days', x.graded_at + interval '2 days', now()
FROM answer_assessments x JOIN attempt_answers aa ON aa.id = x.attempt_answer_id
WHERE aa.review_requested_at IS NOT NULL
ORDER BY hashtext(x.id::text) LIMIT 300;

-- @step Điểm từng lượt làm bài
ANALYZE attempt_answers;
WITH per_skill AS (
  SELECT a.id, a.ord IS NULL AS is_full, l.lr, l.skill,
         count(*) FILTER (WHERE aa.is_correct) AS correct,
         count(*) FILTER (WHERE aa.is_correct = false) AS wrong,
         count(*) FILTER (WHERE l.lr AND aa.id IS NULL) AS skipped,
         count(*) AS total, sum(l.max_score) AS open_max, coalesce(sum(s.score), 0) AS open_raw
  FROM att a
  JOIN layout l ON l.lr = (a.exam <= 30) AND (a.ord IS NULL OR a.ord = l.ord)
  LEFT JOIN attempt_answers aa
    ON aa.attempt_id = a.id AND aa.exam_question_id = pg_temp.uid(7, a.exam * 1000 + l.pos)
  LEFT JOIN answer_assessments s ON s.attempt_answer_id = aa.id AND s.grader = 'AI'
  WHERE a.k % 33 <> 0
  GROUP BY a.id, a.ord, l.lr, l.skill
), scaled AS (
  SELECT *, CASE
    WHEN lr AND is_full THEN greatest(5, round(correct * 99.0 / total) * 5)
    WHEN lr THEN round(correct * 100.0 / total, 2)
    ELSE round(open_raw * 20 / open_max) * 10 END AS score
  FROM per_skill
), totals AS (
  SELECT id, sum(correct) AS correct, sum(wrong) AS wrong, sum(skipped) AS skipped,
         CASE WHEN is_full THEN sum(score) ELSE max(score) END AS score,
         jsonb_agg(jsonb_build_object(
           'skill', skill, 'correct', correct, 'wrong', wrong, 'skipped', skipped,
           'total', CASE WHEN lr THEN total ELSE 0 END, 'openCount', CASE WHEN lr THEN 0 ELSE total END,
           'openPending', 0, 'openMax', coalesce(open_max, 0), 'openRaw', open_raw, 'scaled', score
         ) ORDER BY skill) AS skills
  FROM scaled GROUP BY id, is_full
)
UPDATE exam_attempts ea
SET status = 'GRADED', correct_count = t.correct, wrong_count = t.wrong, skipped_count = t.skipped,
    raw_score = t.correct, scaled_score = t.score, skill_scores = t.skills
FROM totals t WHERE t.id = ea.id;

-- @step Nhật ký, thông báo, lượt gọi AI
INSERT INTO login_histories (user_id, success, failure_reason, ip_address, created_at)
SELECT pg_temp.uid(1, 1 + n % 1020), n % 20 <> 0, CASE WHEN n % 20 = 0 THEN 'INVALID_CREDENTIALS' END,
       '10.0.0.' || n % 250, now() - pg_temp.h('l' || n) * interval '180 days'
FROM generate_series(1, 100000) AS n;
INSERT INTO audit_logs (actor_id, action, entity, entity_id, after, created_at)
SELECT pg_temp.uid(1, 1001 + n % 20), 'question.update', 'question', pg_temp.uid(3, 1001 + n % 200),
       '{"status": "ACTIVE"}', now() - pg_temp.h('a' || n) * interval '180 days'
FROM generate_series(1, 30000) AS n;
INSERT INTO ai_usage_logs (user_id, feature, model, status, input_tokens, output_tokens, latency_ms, error_code, created_at)
SELECT pg_temp.uid(1, 1 + n % 1000),
       (ARRAY['SW_GRADING','CHAT','EXPLANATION','ANALYSIS']::ai_feature[])[1 + n % 4], 'gemini-3.5-flash-lite',
       (CASE WHEN n % 25 = 0 THEN 'FAILED' ELSE 'SUCCESS' END)::ai_call_status, 800, 300,
       1000 + (pg_temp.h('ms' || n) * 5000)::int, CASE WHEN n % 25 = 0 THEN '503' END,
       now() - pg_temp.h('ai' || n) * interval '180 days'
FROM generate_series(1, 50000) AS n;
INSERT INTO notifications (user_id, type, title, message, read_at, created_at)
SELECT pg_temp.uid(1, 1 + n % 1000), 'ATTEMPT_GRADED', 'Đã có điểm', 'Bài làm số ' || n || ' đã được chấm xong',
       CASE WHEN n % 5 <> 0 THEN now() END, now() - pg_temp.h('nt' || n) * interval '180 days'
FROM generate_series(1, 20000) AS n;

-- @step Cập nhật thống kê cho bộ tối ưu truy vấn
VACUUM ANALYZE;
