let themeBtn = document.getElementById("theme-btn");

function setDark() {
    document.body.classList.add("dark");
    themeBtn.textContent = "☀️";
    themeBtn.removeEventListener("click", setDark);
    themeBtn.addEventListener("click", setLight);
}

function setLight() {
    document.body.classList.remove("dark");
    themeBtn.textContent = "🌙";
    themeBtn.removeEventListener("click", setLight);
    themeBtn.addEventListener("click", setDark);
}

themeBtn.addEventListener("click", setDark);

let likeButtons = document.querySelectorAll(".like-btn");
let dislikeButtons = document.querySelectorAll(".dislike-btn");

for (let i = 0; i < likeButtons.length; i++) {
    likeButtons[i].addEventListener("click", function () {
        let count = this.nextElementSibling;
        count.textContent = Number(count.textContent) + 1;
    });
}

for (let i = 0; i < dislikeButtons.length; i++) {
    dislikeButtons[i].addEventListener("click", function () {
        let count = this.nextElementSibling;
        count.textContent = Number(count.textContent) + 1;
    });
}

let searchInput = document.getElementById("search-input");

if (searchInput) {
    searchInput.addEventListener("input", function () {
        let text = searchInput.value.toLowerCase();
        let cards = document.querySelectorAll(".thread-card");

        for (let i = 0; i < cards.length; i++) {
            let title = cards[i].querySelector("h2").textContent.toLowerCase();
            if (title.includes(text)) {
                cards[i].style.display = "flex";
            } else {
                cards[i].style.display = "none";
            }
        }
    });

    document.querySelector(".search-form").addEventListener("submit", function (event) {
        event.preventDefault();
    });
}

let loginForm = document.getElementById("login-form");

if (loginForm) {
    let loginInput = document.getElementById("login");
    let passwordInput = document.getElementById("password");
    let message = document.getElementById("login-message");

    loginInput.addEventListener("blur", function () {
        if (loginInput.value.length < 3 || loginInput.value.includes(" ")) {
            message.textContent = "Login must be at least 3 characters and without spaces";
            message.className = "error-msg";
        } else {
            message.textContent = "";
        }
    });

    loginForm.addEventListener("submit", function (event) {
        event.preventDefault();

        if (loginInput.value == "admin" && passwordInput.value == "12345") {
            message.textContent = "Welcome, admin!";
            message.className = "success-msg";
        } else {
            message.textContent = "Wrong login or password";
            message.className = "error-msg";
        }
    });
}
