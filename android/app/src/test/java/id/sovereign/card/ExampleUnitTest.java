package id.sovereign.card;

import static org.junit.Assert.*;

import org.junit.Test;

public class ExampleUnitTest {

    @Test
    public void packageNamespace_isConfigured() {
        assertEquals("id.sovereign.card", MainActivity.class.getPackage().getName());
    }
}
