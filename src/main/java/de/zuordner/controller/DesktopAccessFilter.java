package de.zuordner.controller;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/** Die Windows-App nimmt nur lokale Aufrufe und Browseranfragen der eigenen Oberfläche an. */
@Component
public class DesktopAccessFilter extends OncePerRequestFilter {
    private static final Set<String> LOCAL = Set.of("localhost", "127.0.0.1", "[::1]", "::1");

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (SystemController.isDesktopMode()) {
            String origin = request.getHeader("Origin");
            String expected = request.getScheme() + "://" + request.getHeader("Host");
            if (!LOCAL.contains(request.getServerName()) || (origin != null && !expected.equalsIgnoreCase(origin))) {
                response.sendError(HttpServletResponse.SC_FORBIDDEN);
                return;
            }
            if (request.getRequestURI().startsWith("/api/")) response.setHeader("Cache-Control", "no-store");
        }
        chain.doFilter(request, response);
    }
}
