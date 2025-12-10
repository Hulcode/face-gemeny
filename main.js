class Ui {
  constructor() {
    this.promptForm = document.querySelector(".prompt-form");
    this.promptInput = document.querySelector(".prompt-input");
    this.chatContainer = document.querySelector(".chats-container");
    this.container = document.querySelector(".container");
    this.fileUpload = document.querySelector(".file-upload-wrapper");
    this.fileInput = document.querySelector("#file-input");
    this.addButton = document.querySelector("#add-file-btn");
    this.cancelButton = document.querySelector("#cancel-file-btn");
    this.stopButton = document.querySelector("#stop-response-btn");
    this.deleteButton = document.querySelector("#delete-chats-btn");
    this.themeToggle = document.querySelector("#theme-toggle-btn");
    this.suggestionItems = document.querySelectorAll(".suggestion-item");
  }
}

class Vars {
  constructor() {
    this.userMessage = "";
    this.API_KEY = "AIzaSyBGV8sxRXVa_J32pDyHOsraS2WZwUJ8Y38"; //AIzaSyDtJP2X4pQa_kaB0a9-DBRUjNLwRGkOtLk,AIzaSyBGV8sxRXVa_J32pDyHOsraS2WZwUJ8Y38,AIzaSyCLWvoWUw4l1TXmQfHshOeuWfzstJFqke0,AIzaSyASpdAC0uLA9a4d0hnX1MxEOZwVvOtFWlw
    this.API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-robotics-er-1.5-preview:generateContent?key=${this.API_KEY}`;
    this.chatHistory = [];
    this.userData = { message: "", file: {} };
    this.typingInterval;
    this.controller;
  }
}

class AiGem {
  constructor() {
    this.ui = new Ui();
    this.vars = new Vars();
    this.eventSetter();
    this.themeSetter();
  }
  themeSetter() {
    const isLightTheme = localStorage.getItem("theme") === "light_mode";
    document.body.classList.toggle("light-theme", isLightTheme);
    this.ui.themeToggle.innerHTML = isLightTheme
      ? `<i class="fa-solid fa-moon"></i>`
      : `<i class="fa-solid fa-sun"></i>`;
  }
  eventSetter() {
    this.ui.promptForm.addEventListener("submit", (e) =>
      this.handleFormSubmit(e)
    );
    this.ui.addButton.addEventListener("click", () =>
      this.ui.fileInput.click()
    );
    this.ui.fileInput.addEventListener("change", () => {
      const file = this.ui.fileInput.files[0];
      if (!file) return;
      const isImage = file.type.startsWith("image/");
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (e) => {
        this.ui.fileInput.value = "";
        let base64String = e.target.result.split(",")[1];
        this.ui.fileUpload.querySelector(".file-preview").src = e.target.result;
        this.ui.fileUpload.classList.add(
          "active",
          isImage ? "img-attached" : "file-attached"
        );
        this.vars.userData.file = {
          fileName: file.name,
          data: base64String,
          mime_type: file.type,
          isImage,
        };
      };
    });
    this.ui.suggestionItems.forEach((item) => {
      item.addEventListener("click", () => {
        this.ui.promptInput.value = item
          .querySelector(".text")
          .textContent.trim();
        this.ui.promptForm.dispatchEvent(new Event("submit"));
        document.body.classList.add("chats-active");
      });
    });
    this.ui.cancelButton.addEventListener("click", () => {
      this.vars.userData.file = {};
      this.ui.fileUpload.classList.remove(
        "active",
        "img-attached",
        "file-attached"
      );
    });
    this.ui.stopButton.addEventListener("click", () => {
      this.vars.userData.file = {};
      clearInterval(this.vars.typingInterval);
      this.vars.controller?.abort();
      const lastBotMsg = this.ui.chatContainer.querySelector(
        ".bot-message.loading"
      );
      if (lastBotMsg) {
        lastBotMsg.classList.remove("loading");
      }
      document.body.classList.remove("bot-responding");
    });
    this.ui.deleteButton.addEventListener("click", () => {
      this.vars.chatHistory.length = 0;
      this.ui.chatContainer.innerHTML = "";
      document.body.classList.remove("bot-responding", "chats-active");
    });
    this.ui.themeToggle.addEventListener("click", () => {
      const isLightTheme = document.body.classList.toggle("light-theme");
      localStorage.setItem("theme", isLightTheme ? "light_mode" : "dark_mode");
      this.ui.themeToggle.innerHTML = isLightTheme
        ? `<i class="fa-solid fa-moon"></i>`
        : `<i class="fa-solid fa-sun"></i>`;
    });
    document.addEventListener("click", ({ target }) => {
      // ✓ Fix typo
      const wrapper = document.querySelector(".prompt-wrapper");
      const shouldHide =
        target.classList.contains("prompt-input") ||
        (wrapper.classList.contains("hide-controls") &&
          (target.id === "add-file-btn" || target.id === "stop-response-btn")); // ✓ Consistent
      wrapper.classList.toggle("hide-controls", shouldHide);
    });
  }

  createMessageElement(content, ...classes) {
    let div = document.createElement("div");
    div.classList.add("message", ...classes);
    div.innerHTML = content;
    return div;
  }
  scrollToBottom() {
    this.ui.container.scrollTo({
      top: this.ui.container.scrollHeight,
      behavior: "auto",
    });
  }
  typingEffect(text, textElement, botMsgDiv) {
    textElement.textContent = "";
    const words = text.split(" ");
    let wordIndex = 0;
    this.vars.typingInterval = setInterval(() => {
      if (wordIndex < words.length) {
        textElement.textContent +=
          (wordIndex === 0 ? "" : " ") + words[wordIndex++];
        this.scrollToBottom();
      } else {
        botMsgDiv.classList.remove("loading");
        document.body.classList.remove("bot-responding");
        clearInterval(this.vars.typingInterval);
      }
    }, 90);
  }
  async generateResponse(botMsgDiv) {
    const textElement = botMsgDiv.querySelector(".message-text");
    this.vars.controller = new AbortController();

    // Add user message to history
    this.vars.chatHistory.push({
      role: "user",
      parts: [
        { text: this.vars.userMessage },
        ...(this.vars.userData.file.data
          ? [
              {
                inline_data: (({ fileName, isImage, ...rest }) => rest)(
                  this.vars.userData.file
                ),
              },
            ]
          : []),
      ],
    });

    try {
      const response = await fetch(this.vars.API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: this.vars.chatHistory }),
        signal: this.vars.controller.signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error.message);
      }

      // Extract AI response - MUST be inside try block
      const aiResponse = data.candidates[0].content.parts[0].text
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .trim();
      textElement.textContent = aiResponse;
      // Add AI response to history
      this.typingEffect(aiResponse, textElement, botMsgDiv);
      this.vars.chatHistory.push({
        role: "model",
        parts: [{ text: aiResponse }],
      });
    } catch (error) {
      console.error("API Error:", error);
      throw error; // Re-throw to handle in handleFormSubmit
    } finally {
      this.vars.userData.file = {};
    }
  }

  handleFormSubmit(e) {
    e.preventDefault();

    this.vars.userMessage = this.ui.promptInput.value.trim();

    if (
      !this.vars.userMessage ||
      document.body.classList.contains("bot-responding")
    ) {
      return;
    }

    this.ui.promptInput.value = "";
    this.vars.userData.message = this.vars.userMessage;
    document.body.classList.add("bot-responding", "chats-active");
    this.ui.fileUpload.classList.remove(
      "active",
      "img-attached",
      "file-attached"
    );
    // Create user message
    const userMsgHTML = `<p class="message-text">${this.vars.userMessage}${
      this.vars.userData.file.data
        ? this.vars.userData.file.isImage
          ? `<img src="data:${this.vars.userData.file.mime_type};base64,${this.vars.userData.file.data}" class="img-attachment"/>`
          : `<span class="file-attachment">   <i class="fa-regular fa-file"></i> ${this.vars.userData.file.fileName}</span>`
        : ""
    }</p>`;
    const userMsgDiv = this.createMessageElement(userMsgHTML, "user-message");

    this.ui.chatContainer.appendChild(userMsgDiv); //

    // Create bot loading message
    setTimeout(async () => {
      const botMsgHTML = `
        <img src="image/gemini-chatbot-logo.svg" class="avatar" />
        <p class="message-text">Just a sec...</p>
      `;
      const botMsgDiv = this.createMessageElement(
        botMsgHTML,
        "bot-message",
        "loading"
      );
      this.ui.chatContainer.appendChild(botMsgDiv);

      try {
        // Wait for AI response
        await this.generateResponse(botMsgDiv);
        this.scrollToBottom();
        // Update bot message with actual response
      } catch (error) {
        // Show error message to user
        botMsgDiv.querySelector(".message-text").textContent =
          "Sorry, something went wrong. Please try again.";
        botMsgDiv.classList.remove("loading");
        document.body.classList.remove("bot-responding");
      }
    }, 600);
  }
}

// Initialize app when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  const app = new AiGem();
});
