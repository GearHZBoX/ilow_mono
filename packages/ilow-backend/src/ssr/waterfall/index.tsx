import React, { useState } from 'react';

export const WaterfallEntry = () => {
  const [count, setCount] = useState(0);

  return (
    <div>
      hydrate from server {count}
      <button onClick={() => setCount((prev) => prev + 1)}>increase</button>
    </div>
  );
};
