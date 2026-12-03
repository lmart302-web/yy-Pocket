console.log("todo.js 실행");

import { app } from "./firebase.js";
import { adminReady } from "./auth.js";

import {
    getFirestore,
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    orderBy,
    doc
}
from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const db = getFirestore(app);



/* ===========================
   탭 전환
=========================== */

const tabBtns = document.querySelectorAll(".tab-btn");
const panels = document.querySelectorAll(".tab-panel");

function showTab(name){

    tabBtns.forEach(btn=>{

        const on = btn.dataset.tab === name;

        btn.classList.toggle("active", on);
        btn.setAttribute("aria-selected", on);

    });

    panels.forEach(p=>{

        p.classList.toggle(
            "active",
            p.id === "tab-" + name
        );

    });

    history.replaceState(null, "", "#" + name);

}

tabBtns.forEach(btn=>{

    btn.addEventListener("click",()=>{

        showTab(btn.dataset.tab);

    });

});

// 새로고침해도 보던 탭 유지 (#todo)
showTab(
    location.hash === "#todo" ? "todo" : "money"
);



/* ===========================
   좌우로 쓸어서 탭 바꾸기 (스마트폰)
=========================== */

const tabOrder = ["money", "todo"];

let startX = 0;
let startY = 0;
let tracking = false;

document.addEventListener("touchstart",(e)=>{

    const t = e.touches[0];

    // 입력칸을 만지거나 화면 가장자리(뒤로가기 제스처)에서 시작하면 무시
    tracking =
    e.touches.length === 1
    && !e.target.closest("input, select, textarea")
    && t.clientX > 24
    && t.clientX < window.innerWidth - 24;

    startX = t.clientX;
    startY = t.clientY;

},{ passive:true });

document.addEventListener("touchend",(e)=>{

    if(!tracking) return;

    tracking = false;

    // 로그인 화면에서는 동작하지 않아요
    if(document.getElementById("appView").hidden) return;

    const t = e.changedTouches[0];

    const dx = t.clientX - startX;
    const dy = t.clientY - startY;

    // 옆으로 충분히 길게, 위아래보다 훨씬 많이 움직였을 때만
    if(Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

    const current = document
    .querySelector(".tab-btn.active")
    .dataset.tab;

    const index = tabOrder.indexOf(current);

    // 왼쪽으로 쓸면 다음 탭, 오른쪽으로 쓸면 이전 탭
    const next = dx < 0 ? index + 1 : index - 1;

    if(next < 0 || next >= tabOrder.length) return;

    showTab(tabOrder[next]);

    window.scrollTo(0, 0);

},{ passive:true });



/* ===========================
   할일
=========================== */

const todoForm = document.getElementById("todoForm");
const todoInput = document.getElementById("todoInput");
const todoList = document.getElementById("todoList");
const todoCount = document.getElementById("todoCount");
const clearDoneBtn = document.getElementById("clearDoneBtn");

const todoRef = collection(db, "todos");

let todos = [];


async function loadTodos(){

    try{

        const q = query(todoRef, orderBy("createdAt","asc"));

        const snapshot = await getDocs(q);

        todos = snapshot.docs.map(d=>({
            id: d.id,
            ...d.data()
        }));

        renderTodos();

    }

    catch(error){

        console.error(error);

        todoList.innerHTML =
        `<li class="empty">
            불러오지 못했어요. 잠시 후 다시 시도해 주세요.
        </li>`;

    }

}


function renderTodos(){

    todoList.innerHTML = "";

    const remain = todos.filter(t=>!t.done).length;

    todoCount.textContent =
    todos.length === 0
    ? "할일"
    : `남은 할일 ${remain}개`;

    clearDoneBtn.style.display =
    todos.some(t=>t.done) ? "block" : "none";

    if(todos.length === 0){

        todoList.innerHTML =
        `<li class="empty">
            할일을 추가해 보세요.
        </li>`;

        return;

    }

    // 안 한 일 먼저, 완료한 일은 아래로
    const sorted = [
        ...todos.filter(t=>!t.done),
        ...todos.filter(t=>t.done)
    ];

    sorted.forEach(t=>{

        const li = document.createElement("li");

        li.className = "todo-item" + (t.done ? " done" : "");

        const label = document.createElement("label");

        const check = document.createElement("input");
        check.type = "checkbox";
        check.checked = !!t.done;

        const text = document.createElement("span");
        text.textContent = t.text;

        label.append(check, text);

        const del = document.createElement("button");
        del.className = "delete-btn";
        del.textContent = "삭제";

        check.addEventListener("change", async()=>{

            t.done = check.checked;

            renderTodos();

            try{

                await updateDoc(
                    doc(db,"todos",t.id),
                    { done: t.done }
                );

            }

            catch(error){

                console.error(error);
                alert("저장 실패");
                loadTodos();

            }

        });

        del.addEventListener("click", async()=>{

            todos = todos.filter(x=>x.id !== t.id);

            renderTodos();

            try{

                await deleteDoc(doc(db,"todos",t.id));

            }

            catch(error){

                console.error(error);
                alert("삭제 실패");
                loadTodos();

            }

        });

        li.append(label, del);

        todoList.appendChild(li);

    });

}


todoForm.addEventListener("submit", async(e)=>{

    e.preventDefault();

    const text = todoInput.value.trim();

    if(!text) return;

    todoInput.value = "";

    try{

        const data = {
            text,
            done: false,
            createdAt: Date.now()
        };

        const ref = await addDoc(todoRef, data);

        todos.push({ id: ref.id, ...data });

        renderTodos();

    }

    catch(error){

        console.error(error);

        alert("저장 실패");

    }

});


clearDoneBtn.addEventListener("click", async()=>{

    const done = todos.filter(t=>t.done);

    if(done.length === 0) return;

    if(!confirm(`완료한 ${done.length}개를 지울까요?`)) return;

    try{

        await Promise.all(
            done.map(t=>deleteDoc(doc(db,"todos",t.id)))
        );

        todos = todos.filter(t=>!t.done);

        renderTodos();

    }

    catch(error){

        console.error(error);

        alert("삭제 실패");

        loadTodos();

    }

});


adminReady.then(loadTodos);
