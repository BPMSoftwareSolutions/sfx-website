package com.brewsupply.warehouse;

import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Every refusal and failure as a problem, its code beside the status. */
@RestControllerAdvice
public class Problems {

    @ExceptionHandler(Refused.class)
    public ProblemDetail refused(Refused e) {
        return problem(e.status(), e.getMessage());
    }

    @ExceptionHandler(DataAccessException.class)
    public ProblemDetail unavailable(DataAccessException e) {
        return problem(HttpStatus.SERVICE_UNAVAILABLE, "WAREHOUSE_UNAVAILABLE");
    }

    private static ProblemDetail problem(HttpStatus status, String code) {
        ProblemDetail problem = ProblemDetail.forStatus(status);
        problem.setProperty("code", code);
        return problem;
    }
}
