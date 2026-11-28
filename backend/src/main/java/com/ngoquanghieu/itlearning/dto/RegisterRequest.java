package com.ngoquanghieu.itlearning.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class RegisterRequest {
    private String username;
    private String email;
    private String fullname;
    private String password;
    private String confirmPassword;
    private String role;
    private Boolean agree;
}
