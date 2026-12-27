package com.example.demo.web;

public class NotFoundException extends RuntimeException {

	public NotFoundException(String resource, Long id) {
		super(resource + " with id " + id + " was not found");
	}
}
