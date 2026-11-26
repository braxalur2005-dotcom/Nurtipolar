import React from "react";
import "./card.css";

export default function Card({ icon: Icon, title, value, description }) {
  return (
    <article className="card">
      <h3 className="card-title">{title}</h3>
      {Icon && <span className="card-icon" aria-hidden="true"><Icon size={21} /></span>}
      <div className="card-body">
        <p className="card-value">{value}</p>
        <p className="card-description">{description}</p>
      </div>
    </article>
  );
}