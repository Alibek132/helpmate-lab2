import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { ErrorState, LoadingState } from "../components/AsyncState.jsx";
import { formatSalary } from "./JobsPage.jsx";
import UserAvatar from "../components/UserAvatar.jsx";

export default function StudentProfilePage() {
  const { id } = useParams();
  const [student, setStudent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getStudent(id).then(({ student: nextStudent }) => setStudent(nextStudent)).catch((requestError) => setError(requestError.message));
  }, [id]);

  if (error) return <div className="page-main"><div className="container"><ErrorState message={error} /></div></div>;
  if (!student) return <div className="page-main"><div className="container"><LoadingState /></div></div>;

  return (
    <div className="page-main">
      <div className="container">
        <section className="profile-header">
          <UserAvatar name={student.name} image={student.avatar_image} large />
          <div><p className="eyebrow">Открыт к предложениям</p><h1>{student.name}</h1><p>{student.specialty}, {student.university}, {student.course} курс</p></div>
          <Link className="button button-primary" to={`/messages?to=${student.user_id}`}>Пригласить</Link>
        </section>
        <div className="profile-layout">
          <div className="card-list">
            <section className="detail-panel"><h2>О себе</h2><p>{student.bio}</p><h2>Навыки</h2><div className="skill-list">{student.skills.map((skill) => <span className="tag" key={skill}>{skill}</span>)}</div></section>
          </div>
          <aside className="sidebar"><h2>Условия</h2><div className="meta-grid"><div className="meta-box"><span>Занятость</span><strong>{student.availability}</strong></div><div className="meta-box"><span>Формат</span><strong>{student.work_format}</strong></div><div className="meta-box"><span>Ожидания</span><strong>{formatSalary(student.expected_salary)}</strong></div><div className="meta-box"><span>Город</span><strong>{student.city}</strong></div></div><Link className="button button-quiet" to="/students">Другие студенты</Link></aside>
        </div>
      </div>
    </div>
  );
}
