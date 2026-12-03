import { app } from "./firebase.js";
import { adminReady } from "./auth.js";

import {
    getFirestore,
    collection,
    getDocs,
    addDoc,
    deleteDoc,
    writeBatch,
    doc
}
from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const db = getFirestore(app);
const ref = collection(db, "moneyRecords");

const balanceEl = document.getElementById("balance");
const recordList = document.getElementById("recordList");
const form = document.getElementById("moneyForm");
const amountInput = document.getElementById("amount");
const memoInput = document.getElementById("memo");

const SHOW_COUNT = 30;

let records = [];


function today(){

    const d = new Date();

    const m = String(d.getMonth()+1).padStart(2,"0");
    const day = String(d.getDate()).padStart(2,"0");

    return `${d.getFullYear()}-${m}-${day}`;

}


// 지난 날짜의 내역을 지우고, 잔액만 "이월" 한 줄로 남겨요.
// (서버 없이 앱 안에서 처리해서, 자정 이후 처음 열 때 실행돼요)
async function foldOldRecords(){

    const t = today();

    const old = records.filter(r=>
        r.id !== "carry" && r.date && r.date < t
    );

    if(old.length === 0) return;

    const targets = old.slice(0, 450);

    const carry = records.find(r=>r.id === "carry");

    const fold = carry ? [...targets, carry] : targets;

    const net = fold.reduce((sum,r)=>
        r.type === "income"
        ? sum + r.amount
        : sum - r.amount
    ,0);

    const batch = writeBatch(db);

    targets.forEach(r=>{
        batch.delete(doc(db,"moneyRecords",r.id));
    });

    const carryRef = doc(db,"moneyRecords","carry");

    let newCarry = null;

    if(net === 0){

        if(carry) batch.delete(carryRef);

    }

    else{

        newCarry = {
            date: t,
            type: net > 0 ? "income" : "expense",
            amount: Math.abs(net),
            memo: "어제까지 이월",
            carry: true,
            createdAt: 0
        };

        batch.set(carryRef, newCarry);

    }

    await batch.commit();

    records = records.filter(r=>
        !targets.includes(r) && r.id !== "carry"
    );

    if(newCarry){

        records.push({ id:"carry", ...newCarry });

    }

}


async function loadRecords(){

    try{

        const snapshot = await getDocs(ref);

        records = snapshot.docs.map(d=>({
            id: d.id,
            ...d.data()
        }));

        try{

            await foldOldRecords();

        }

        catch(error){

            console.error("이월 정리 실패", error);

        }

        // 최신순 (같은 날이면 나중에 쓴 것이 위로)
        records.sort((a,b)=>
            (b.date||"").localeCompare(a.date||"")
            || (b.createdAt||0) - (a.createdAt||0)
        );

        render();

    }

    catch(error){

        console.error(error);

        recordList.innerHTML =
        `<li class="empty">불러오지 못했어요 (${error.code || error.message})</li>`;

    }

}


function render(){

    // 잔액 = 지금까지 받은 돈 - 쓴 돈
    const balance = records.reduce((sum,r)=>
        r.type === "income"
        ? sum + r.amount
        : sum - r.amount
    ,0);

    balanceEl.textContent = balance.toLocaleString() + "원";
    balanceEl.classList.toggle("minus", balance < 0);

    recordList.innerHTML = "";

    if(records.length === 0){

        recordList.innerHTML =
        `<li class="empty">아직 내역이 없어요.</li>`;

        return;

    }

    records.slice(0, SHOW_COUNT).forEach(r=>{

        const isIncome = r.type === "income";

        const li = document.createElement("li");

        const info = document.createElement("div");
        info.className = "record-info";

        const dateEl = document.createElement("span");
        dateEl.className = "record-date";
        dateEl.textContent = r.date;

        const title = document.createElement("span");
        title.className = "record-category";
        // 예전에 저장한 카테고리가 있으면 같이 보여줘요
        title.textContent =
        [r.category, r.memo].filter(Boolean).join(" · ")
        || (isIncome ? "받은 돈" : "쓴 돈");

        info.append(dateEl, title);

        const right = document.createElement("div");
        right.className = "record-right";

        const money = document.createElement("span");
        money.className =
        "record-money " + (isIncome ? "income-money" : "expense-money");
        money.textContent =
        (isIncome ? "+" : "-") + r.amount.toLocaleString() + "원";

        const del = document.createElement("button");
        del.className = "delete-btn";
        del.textContent = "삭제";

        del.addEventListener("click", async()=>{

            if(!confirm("삭제할까요?")) return;

            try{

                await deleteDoc(doc(db,"moneyRecords",r.id));

                records = records.filter(x=>x.id !== r.id);

                render();

            }

            catch(error){

                console.error(error);

                alert("삭제 실패");

            }

        });

        right.append(money, del);

        li.append(info, right);

        recordList.appendChild(li);

    });

    if(records.length > SHOW_COUNT){

        const more = document.createElement("li");
        more.className = "empty";
        more.textContent = `최근 ${SHOW_COUNT}개만 보여요`;
        recordList.appendChild(more);

    }

}


form.addEventListener("submit", async(e)=>{

    e.preventDefault();

    const type =
    form.querySelector("input[name='type']:checked").value;

    const amount = Number(amountInput.value);

    if(!amount || amount <= 0) return;

    const data = {
        date: today(),
        type,
        amount,
        memo: memoInput.value.trim(),
        createdAt: Date.now()
    };

    try{

        const added = await addDoc(ref, data);

        records.unshift({ id: added.id, ...data });

        records.sort((a,b)=>
            (b.date||"").localeCompare(a.date||"")
            || (b.createdAt||0) - (a.createdAt||0)
        );

        render();

        amountInput.value = "";
        memoInput.value = "";
        amountInput.focus();

    }

    catch(error){

        console.error(error);

        alert("저장 실패: " + (error.code || error.message));

    }

});


adminReady.then(()=>{

    loadRecords();

    // 화면을 켜 둔 채 자정이 지났다면, 다시 볼 때 새로 정리해요
    let lastDay = today();

    document.addEventListener("visibilitychange",()=>{

        if(
            document.visibilityState === "visible"
            && today() !== lastDay
        ){

            lastDay = today();

            loadRecords();

        }

    });

});
