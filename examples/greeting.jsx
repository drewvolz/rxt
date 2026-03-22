function Greeting({ name, isVip }) {
  return (
    <div className="greeting-container">
      {isVip && <h1 className="vip">VIP Welcome, {name}!</h1>}
      <h1>Hello, {name}!</h1>
      <p>Nice to see you today.</p>
    </div>
  );
}
