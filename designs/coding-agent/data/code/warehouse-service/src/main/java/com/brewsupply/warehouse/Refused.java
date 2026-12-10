package com.brewsupply.warehouse;

import org.springframework.http.HttpStatus;

/** A request the service turns down: the status it answers with, and its code as the message. */
public class Refused extends RuntimeException {

    private final HttpStatus status;

    public Refused(HttpStatus status, String code) {
        super(code);
        this.status = status;
    }

    public HttpStatus status() {
        return status;
    }
}
