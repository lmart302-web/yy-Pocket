import { app } from "./firebase.js";
import { adminReady } from "./auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    setDoc
}
from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const db = getFirestore(app);

// 기존 moneyRecords 컬렉션 안에 문서 1개("cash")로 저장해요.
// (Firestore 규칙을 새로 바꿀 필요가 없어요)
const cashRef = doc(db, "moneyRecords", "cash");

const BILLS = [50000, 10000, 5000, 1000];

const balanceEl = document.getElementById("balance");
const billMsg = document.getElementById("billMsg");
const rows = document.querySelectorAll(".bill-row");

let counts = { 50000:0, 10000:0, 5000:0, 1000:0 };


function won(n){

    return n.toLocaleString() + "원";

}

function clean(v){

    const n = Math.floor(Number(v));

    return Number.isFinite(n) && n > 0 ? n : 0;

}

function render(){

    let total = 0;

    rows.forEach(row=>{

        const bill = Number(row.dataset.bill);
        const n = counts[bill];

        total += bill * n;

        const input = row.querySelector(".bill-count");

        // 입력 중인 칸은 덮어쓰지 않아요
        if(document.activeElement !== input){

            input.value = n;

        }

        row.querySelector(".bill-sum").textContent = won(bill * n);

    });

    balanceEl.textContent = won(total);

}

let saveTimer = null;

function save(){

    clearTimeout(saveTimer);

    saveTimer = setTimeout(async()=>{

        try{

            await setDoc(cashRef, {
                b50000: counts[50000],
                b10000: counts[10000],
                b5000: counts[5000],
                b1000: counts[1000],
                updatedAt: Date.now()
            });

            billMsg.textContent = "";

        }

        catch(error){

            console.error(error);

            billMsg.textContent =
            "저장 실패 (" + (error.code || error.message) + ")";

        }

    }, 400);

}

function setCount(bill, value){

    counts[bill] = clean(value);

    render();
    save();

}


rows.forEach(row=>{

    const bill = Number(row.dataset.bill);
    const input = row.querySelector(".bill-count");

    row.querySelectorAll(".step").forEach(btn=>{

        btn.addEventListener("click",()=>{

            setCount(bill, counts[bill] + Number(btn.dataset.step));

        });

    });

    input.addEventListener("input",()=>{

        counts[bill] = clean(input.value);

        render();
        save();

    });

    input.addEventListener("blur",()=>{

        input.value = counts[bill];

    });

});


async function loadCash(){

    try{

        const snap = await getDoc(cashRef);

        if(snap.exists()){

            const d = snap.data();

            counts = {
                50000: clean(d.b50000),
                10000: clean(d.b10000),
                5000: clean(d.b5000),
                1000: clean(d.b1000)
            };

        }

        render();

    }

    catch(error){

        console.error(error);

        billMsg.textContent =
        "불러오지 못했어요 (" + (error.code || error.message) + ")";

    }

}


adminReady.then(loadCash);
