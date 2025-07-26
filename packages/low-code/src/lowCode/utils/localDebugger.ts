

export function getCodeFromLocal(port: number = 9001) {
  const url = `http://localhost:${port}/js/main.js`;

  fetch(url).then(res => res.text()).then((res => console.log("res", res)));
}