package com.ngoquanghieu.itlearning.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;

@Controller
@RequestMapping("/flashcards")
public class FlashcardController {

    // Redirect tất cả các request liên quan đến flashcards về trang Luyện tập & Thi thử gộp chung
    @GetMapping({"", "/", "/**"})
    public String redirectToPractice() {
        return "redirect:/practice";
    }
}
