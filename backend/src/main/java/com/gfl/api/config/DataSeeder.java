package com.gfl.api.config;

import com.gfl.api.dto.LogoSyncDTO;
import com.gfl.api.service.TeamService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import java.io.InputStream;
import java.util.List;

@Configuration
@RequiredArgsConstructor
@Slf4j
public class DataSeeder {

    private final TeamService teamService;

    @Bean
    CommandLineRunner initDatabase() {
        return args -> {
            Resource manifest = new FileSystemResource("../frontend/src/assets/logos-manifest.json");
            if (!manifest.isReadable()) {
                manifest = new ClassPathResource("logos-manifest.json");
            }
            try (InputStream input = manifest.getInputStream()) {
                List<LogoSyncDTO> logos = new ObjectMapper().readValue(input, new TypeReference<>() {});
                int added = teamService.importMissingTeams(logos);
                log.info("Imported {} missing teams from {} manifest entries.", added, logos.size());
            } catch (Exception e) {
                log.error("Failed to import missing teams from {}", manifest, e);
            }
        };
    }
}
