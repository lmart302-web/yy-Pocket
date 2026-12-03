import { app } from "./firebase.js";

import {
    getAuth,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    signOut
}
from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";

// Firestore 규칙에 적은 관리자 UID와 같아야 해요
const ADMIN_UID = "btOhpjA4qRaUmQBFiWWU3LImi903";

const auth = getAuth(app);

const loginView = document.getElementById("loginView");
const appView = document.getElementById("appView");
const loginForm = document.getElementById("loginForm");
const loginEmail = document.getElementById("loginEmail");
const loginPw = document.getElementById("loginPw");
const googleBtn = document.getElementById("googleBtn");
const logoutBtn = document.getElementById("logoutBtn");
const loginMsg = document.getElementById("loginMsg");


function message(text){

    loginMsg.textContent = text;

}

function errorText(error){

    switch(error.code){

        case "auth/invalid-credential":
        case "auth/wrong-password":
        case "auth/user-not-found":
        case "auth/invalid-email":
            return "이메일 또는 비밀번호가 맞지 않아요.";

        case "auth/too-many-requests":
            return "시도가 너무 많아요. 잠시 후 다시 해 주세요.";

        case "auth/operation-not-allowed":
            return "이 로그인 방식이 Firebase에서 켜져 있지 않아요.";

        case "auth/unauthorized-domain":
            return "이 주소가 Firebase 승인된 도메인에 없어요.";

        case "auth/popup-closed-by-user":
        case "auth/cancelled-popup-request":
            return "";

        default:
            return "로그인 실패: " + (error.code || error.message);

    }

}


// 관리자로 로그인하면 이 Promise가 끝나요.
// index.js, todo.js는 이걸 기다린 뒤에 데이터를 불러와요.
export const adminReady = new Promise(resolve=>{

    let opened = false;

    onAuthStateChanged(auth, async(user)=>{

        if(!user){

            appView.hidden = true;
            loginView.hidden = false;

            return;

        }

        if(user.uid !== ADMIN_UID){

            await signOut(auth);

            message("관리자 계정이 아니에요.");

            return;

        }

        loginView.hidden = true;
        appView.hidden = false;

        message("");

        if(!opened){

            opened = true;

            resolve(user);

        }

    });

});


loginForm.addEventListener("submit", async(e)=>{

    e.preventDefault();

    message("");

    try{

        await signInWithEmailAndPassword(
            auth,
            loginEmail.value.trim(),
            loginPw.value
        );

        loginPw.value = "";

    }

    catch(error){

        console.error(error);

        message(errorText(error));

    }

});


googleBtn.addEventListener("click", async()=>{

    message("");

    try{

        await signInWithPopup(auth, new GoogleAuthProvider());

    }

    catch(error){

        console.error(error);

        message(errorText(error));

    }

});


logoutBtn.addEventListener("click", async()=>{

    await signOut(auth);

    location.reload();

});
